// Met à jour les données « vivantes » du site :  node scripts/update.js
// - écoutes Spotify et vues YouTube par artiste, titres les plus écoutés, classements du jour
//   Spotify et Apple Music (source : kworb.net) et classement Deezer (source : api.deezer.com)
// - data.js à partir des CSV du dossier data/
// Aucune dépendance : Node 18 ou plus. Lancé chaque jour par .github/workflows/update-data.yml.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const UA = 'Mozilla/5.0 (compatible; streaming-dashboard; mise a jour quotidienne)';

const decode = (t) => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).trim();
const num = (t) => { const v = parseFloat(decode(t).replace(/,/g, '').replace(/^\+/, '')); return Number.isFinite(v) ? v : null; };

async function page(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(url + ' : HTTP ' + r.status);
  return r.text();
}
function rows(html) {
  const body = html.split('<tbody>')[1];
  if (!body) throw new Error('tableau introuvable');
  return body.split('</tbody>')[0].split(/<tr[^>]*>/).slice(1).map((tr) => [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]));
}

async function artistes() {
  const out = rows(await page('https://kworb.net/spotify/artists.html')).map((c) => {
    const id = (c[0].match(/artist\/([A-Za-z0-9]+)/) || [])[1] || '';
    // millions d'écoutes : total, par jour, en artiste principal, en solo, en invité
    return [id, decode(c[0]), num(c[1]), num(c[2]), num(c[3]), num(c[4]), num(c[5])];
  }).filter((a) => a[1] && a[2] != null);
  if (out.length < 500) throw new Error('artistes : seulement ' + out.length + ' lignes');
  return out;
}
async function titres() {
  const out = rows(await page('https://kworb.net/spotify/songs.html')).map((c) => {
    const t = decode(c[0]), i = t.indexOf(' - ');
    return [i < 0 ? '' : t.slice(0, i), i < 0 ? t : t.slice(i + 3), num(c[1]), num(c[2])];
  }).filter((t) => t[1] && t[2] != null).slice(0, 500);
  if (out.length < 100) throw new Error('titres : seulement ' + out.length + ' lignes');
  return out;
}
async function classement(code) {
  const html = await page('https://kworb.net/spotify/country/' + code + '_daily.html');
  const date = (html.match(/Spotify Daily Chart - [^<|]*? - (\d{4})\/(\d{2})\/(\d{2})/) || []).slice(1).join('-');
  const liste = rows(html).map((c) => {
    const liens = [...c[2].matchAll(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
    const titre = liens.filter((l) => l[1].includes('/track/')).map((l) => decode(l[2]))[0] || '';
    const artiste = liens.filter((l) => l[1].includes('/artist/')).map((l) => decode(l[2])).join(', ');
    // position, mouvement, artiste, titre, jours dans le classement, meilleur rang, écoutes du jour, écoutes cumulées
    return [num(c[0]), decode(c[1]), artiste, titre, num(c[3]), num(c[4]), num(c[6]), num(c[10])];
  }).filter((r) => r[0] != null && r[3]).slice(0, 100);
  if (liste.length < 50) throw new Error('classement ' + code + ' : seulement ' + liste.length + ' lignes');
  return { date, liste };
}
async function youtube() {
  // nom, vues cumulées en millions, nombre de vidéos à plus de 100 millions de vues
  const out = rows(await page('https://kworb.net/youtube/archive.html')).map((c) => [decode(c[0]), num(c[1]), num(c[2]), (c[0].match(/artist\/([a-z0-9_-]+)\.html/i) || [])[1] || '']).filter((a) => a[0] && a[1] != null);
  if (out.length < 200) throw new Error('YouTube : seulement ' + out.length + ' lignes');
  return out;
}
async function apple(url, complet) {
  const html = await page(url);
  const liste = rows(html).map((c) => {
    const t = decode(c[2]), i = t.indexOf(' - ');
    return [num(c[0]), decode(c[1]), i < 0 ? '' : t.slice(0, i), i < 0 ? t : t.slice(i + 3), complet ? num(c[3]) : null, complet ? num(c[4]) : null, null, null];
  }).filter((r) => r[0] != null && r[3]).slice(0, 100);
  if (liste.length < 20) throw new Error('Apple Music : seulement ' + liste.length + ' lignes');
  return { date: '', liste };
}
async function deezer() {
  const r = await fetch('https://api.deezer.com/chart/0/tracks?limit=100', { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error('Deezer : HTTP ' + r.status);
  const d = await r.json();
  const liste = (d.data || []).map((t, i) => [i + 1, '', (t.artist && t.artist.name) || '', t.title || '', null, null, null, null]).filter((r) => r[3]);
  deezer.pochettes = {}; (d.data || []).forEach((t) => { if (t.title && t.md5_image) deezer.pochettes[cleTitre((t.artist && t.artist.name) || '', t.title)] = t.md5_image; });
  if (liste.length < 20) throw new Error('Deezer : seulement ' + liste.length + ' lignes');
  return { date: '', liste };
}
// ---------- Fiches détaillées des artistes les plus écoutés ----------
// Pour chacun : ses titres et albums sur Spotify, ses vidéos sur YouTube (source : kworb.net).
// Les 200 premiers sont relus chaque jour ; les suivants par tranches de 100, à tour de rôle :
// tous les artistes suivis ont ainsi une fiche, rafraîchie au moins une fois toutes les quatre semaines.
const NB_FICHES = 200, TRANCHE = 100;
function lignesApres(html, repere) {
  const i = html.indexOf(repere); if (i < 0) return [];
  const bloc = html.slice(i).split('</table>')[0];
  return bloc.split(/<tr[^>]*>/).slice(1).map((tr) => [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1])).filter((c) => c.length >= 3);
}
async function fiches(live) {
  const dir = path.join(root, 'data', 'artistes'); fs.mkdirSync(dir, { recursive: true });
  const slugs = {}; for (const y of live.youtube) if (y[3]) slugs[norm(y[0])] = y[3];
  const garder = new Set(); let faites = 0;
  const reste = live.artistes.slice(NB_FICHES), tours = Math.max(1, Math.ceil(reste.length / TRANCHE)), tour = Math.floor(Date.now() / 86400000) % tours;
  for (const art of live.artistes) if (/^[A-Za-z0-9]+$/.test(art[0])) garder.add(art[0] + '.js');
  for (const art of live.artistes.slice(0, NB_FICHES).concat(reste.slice(tour * TRANCHE, (tour + 1) * TRANCHE))) {
    const id = art[0]; if (!/^[A-Za-z0-9]+$/.test(id)) continue;
    try {
      const fiche = { id, nom: art[1], maj: new Date().toISOString(), titres: [], albums: [], videos: [] };
      // titre, écoutes cumulées, écoutes par jour, 1 si l'artiste est invité, identifiant Spotify du titre
      fiche.titres = lignesApres(await page('https://kworb.net/spotify/artist/' + id + '_songs.html'), 'Song Title').slice(0, 40).map((c) => {
        const t = decode(c[0]); return [t.replace(/^\*\s*/, ''), num(c[1]), num(c[2]), /^\*/.test(t) ? 1 : 0, (c[0].match(/track\/([A-Za-z0-9]+)/) || [])[1] || ''];
      }).filter((t) => t[0] && t[1] != null);
      await pause(200);
      fiche.albums = lignesApres(await page('https://kworb.net/spotify/artist/' + id + '_albums.html'), 'Album Title').slice(0, 25).map((c) => [decode(c[0]), num(c[1]), num(c[2])]).filter((t) => t[0] && t[1] != null);
      await pause(200);
      const slug = slugs[norm(art[1])];
      if (slug) {
        try { fiche.videos = rows(await page('https://kworb.net/youtube/artist/' + slug + '.html')).slice(0, 15).map((c) => [decode(c[0]), num(c[1]), num(c[2]), decode(c[3] || '')]).filter((v) => v[0] && v[1] != null); } catch (e) {}
        await pause(200);
      }
      if (fiche.titres.length) { fs.writeFileSync(path.join(dir, id + '.js'), 'window.STREAMING_ARTISTE = ' + JSON.stringify(fiche) + ';' + String.fromCharCode(10)); faites++; }
    } catch (e) { console.error('Fiche ' + art[1] + ' : ' + e.message); await pause(1500); }
  }
  for (const f of fs.readdirSync(dir)) if (!garder.has(f)) fs.unlinkSync(path.join(dir, f));
  console.log('fiches : ' + faites + ' artistes détaillés');
  return [...garder].filter((f) => fs.existsSync(path.join(dir, f))).map((f) => f.replace(/\.js$/, ''));
}

// ---------- Images (photos d'artistes et pochettes) via l'API Deezer ----------
// On ne stocke que l'identifiant de l'image ; l'adresse complète est reconstruite par la page.
const norm = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const premier = (artiste) => artiste.split(/,| & | feat\.? | x /i)[0].trim();
const cleTitre = (artiste, titre) => norm(premier(artiste)) + '|' + norm(titre.replace(/\s*[(\[].*$/, ''));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function dz(chemin) {
  for (let essai = 0; essai < 3; essai++) {
    try {
      const r = await fetch('https://api.deezer.com/' + chemin, { headers: { 'User-Agent': UA } });
      const d = await r.json();
      if (d && d.error && d.error.code === 4) { await pause(5200); continue; } // quota : on attend
      return d;
    } catch (e) { await pause(800); }
  }
  return null;
}
function anciennes() {
  try {
    const t = fs.readFileSync(path.join(root, 'data', 'live', 'live.js'), 'utf8');
    return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).images || {};
  } catch (e) { return {}; }
}
async function images(live) {
  const vieux = anciennes(), a = Object.assign({}, vieux.a), t = Object.assign({}, vieux.t);
  let appels = 0;
  for (const art of live.artistes.slice(0, 150)) {
    const k = norm(art[1]); if (k in a) continue;
    const d = await dz('search/artist?limit=1&q=' + encodeURIComponent(art[1])); appels++;
    const m = d && d.data && d.data[0] && norm(d.data[0].name) === k && /images\/artist\/([a-f0-9]{16,})\//.exec(d.data[0].picture_medium || '');
    a[k] = m ? m[1] : ''; await pause(120);
  }
  const voulus = new Map();
  for (const c of Object.values(live.classements)) for (const r of c.liste.slice(0, 50)) voulus.set(cleTitre(r[2], r[3]), [premier(r[2]), r[3]]);
  for (const r of live.titres.slice(0, 50)) voulus.set(cleTitre(r[0], r[1]), [premier(r[0]), r[1]]);
  for (const [k, v] of voulus) {
    if (k in t) continue;
    const d = await dz('search/track?limit=1&q=' + encodeURIComponent(v[0] + ' ' + v[1].replace(/\s*[(\[].*$/, ''))); appels++;
    const x = d && d.data && d.data[0];
    t[k] = (x && x.md5_image) || (x && x.album && x.album.md5_image) || ''; await pause(120);
  }
  // On ne garde que ce qui sert encore, pour que le fichier ne grossisse pas indéfiniment.
  const ga = {}, gt = {};
  for (const art of live.artistes.slice(0, 150)) { const k = norm(art[1]); if (a[k]) ga[k] = a[k]; }
  for (const k of voulus.keys()) if (t[k]) gt[k] = t[k];
  console.log('images : ' + Object.keys(ga).length + ' photos, ' + Object.keys(gt).length + ' pochettes (' + appels + ' appels Deezer)');
  return { a: ga, t: gt };
}
function csv() {
  const dir = path.join(root, 'data'), out = {};
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.csv')).sort()) out[f.replace(/\.csv$/, '')] = fs.readFileSync(path.join(dir, f), 'utf8').trim();
  fs.writeFileSync(path.join(root, 'data.js'), '// Fichier généré par scripts/update.js : ne pas modifier à la main.\nwindow.STREAMING_CSV = ' + JSON.stringify(out, null, 1) + ';\n');
  return Object.keys(out).length;
}

(async () => {
  console.log('data.js : ' + csv() + ' jeux de données CSV');
  if (process.argv.includes('--csv')) return;
  // Tout est récupéré avant d'écrire : en cas d'échec, les fichiers précédents restent en place.
  const [a, t, monde, france] = [await artistes(), await titres(), await classement('global'), await classement('fr')];
  const [yt, am, af, dz] = [await youtube(), await apple('https://kworb.net/apple_songs/', true), await apple('https://kworb.net/charts/apple_s/fr.html', false), await deezer()];
  const jour = new Date().toISOString().slice(0, 10); am.date = af.date = dz.date = jour;
  const live = { maj: new Date().toISOString(), source: 'kworb.net, api.deezer.com', artistes: a, titres: t, youtube: yt,
    classements: { spotify_monde: monde, spotify_france: france, apple_monde: am, apple_france: af, deezer_monde: dz } };
  try { live.images = await images(live); Object.assign(live.images.t, Object.fromEntries(Object.entries(deezer.pochettes || {}).filter(([k]) => !live.images.t[k]))); }
  catch (e) { live.images = anciennes(); console.error('Images non mises à jour : ' + e.message); }
  if (!process.argv.includes('--sans-fiches')) { try { live.fiches = await fiches(live); } catch (e) { console.error('Fiches non mises à jour : ' + e.message); } }
  if (!live.fiches) { try { live.fiches = fs.readdirSync(path.join(root, 'data', 'artistes')).map((f) => f.replace(/\.js$/, '')); } catch (e) { live.fiches = []; } }
  fs.mkdirSync(path.join(root, 'data', 'live'), { recursive: true });
  fs.writeFileSync(path.join(root, 'data', 'live', 'live.js'), '// Fichier généré par scripts/update.js : ne pas modifier à la main.\nwindow.STREAMING_LIVE = ' + JSON.stringify(live) + ';\n');
  console.log('live.js : ' + yt.length + ' artistes YouTube, ' + am.liste.length + '/' + af.liste.length + ' titres Apple Music, ' + dz.liste.length + ' titres Deezer, ' + a.length + ' artistes, ' + t.length + ' titres, classements du ' + monde.date + ' (monde) et du ' + france.date + ' (France)');
})().catch((e) => { console.error('Mise à jour échouée : ' + e.message); process.exit(1); });
