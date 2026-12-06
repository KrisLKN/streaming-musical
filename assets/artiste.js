// Fiche complète d'un artiste : chiffres par plateforme, titres, discographie, artistes proches.
// Données locales (mises à jour chaque jour) + lectures en direct de Deezer, Apple (iTunes) et Wikipédia.
(function () {
  'use strict';
  var S = window.SD;
  if (!S || !S.el('art-name')) return;
  var LIVE = S.LIVE, fr = S.fr, h = S.h, el = S.el, norm = S.norm, listens = S.listens, kcard = S.kcard, fill = S.fill, T = S.T, EN = S.lang === 'en';
  var A = LIVE ? LIVE.artistes : [];
  var nk = function (t) { return norm(String(t)).replace(/[^a-z0-9]+/g, ' ').trim(); };
  var https = function (u) { return typeof u === 'string' && /^https:\/\//.test(u) ? u : ''; };
  var big = function (n) { return n >= 1e9 ? fr(n / 1e9, 2) + ' ' + T('Md') : n >= 1e6 ? fr(n / 1e6, 1) + ' M' : fr(n); };
  var parts = function (txt) { var m = /^(.*) (Md|M|B)$/.exec(txt); return m ? [m[1], m[2]] : [txt, '']; };
  var year = function (d) { return d && /^\d{4}/.test(d) ? d.slice(0, 4) : ''; };
  var same = function (a, b) { a = nk(a); b = nk(b); return !!a && !!b && (a === b || a.indexOf(b) === 0 || b.indexOf(a) === 0); };
  function card(target, lab, value, rest) { var p = parts(value); kcard(target, lab, p[0], p[1], '', rest); }
  function show(id) { el(id).hidden = false; }
  function link(href, text) { return h('a', { href: href, target: '_blank', rel: 'noopener' }, text); }
  function cover(url, label, size) {
    var sp = h('span', { class: 'thumb' }); if (size) { sp.style.width = sp.style.height = size + 'px'; sp.style.fontSize = Math.round(size * 0.42) + 'px'; }
    sp.appendChild(h('i', {}, (String(label || '?').trim().charAt(0) || '?').toUpperCase()));
    if (https(url)) { var im = h('img', { src: url, alt: '', loading: 'lazy' }); im.addEventListener('error', function () { im.remove(); }); sp.appendChild(im); }
    return sp;
  }
  function jsonp(url, cb) {
    var name = 'cb' + Date.now() + Math.floor(Math.random() * 1e5), sc = document.createElement('script'), done = false;
    function end(d) { if (done) return; done = true; clearTimeout(timer); window[name] = function () {}; sc.remove(); cb(d); }
    var timer = setTimeout(function () { end(null); }, 9000);
    window[name] = end; sc.onerror = function () { end(null); };
    sc.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + name; document.head.appendChild(sc);
  }
  var deezer = function (path, cb) { jsonp('https://api.deezer.com/' + path + (path.indexOf('?') < 0 ? '?' : '&') + 'output=jsonp', cb); };
  function pageFor(name) {
    var k = nk(name);
    for (var i = 0; i < A.length; i++) if (nk(A[i][1]) === k) return 'artiste.html#' + encodeURIComponent(A[i][0]);
    return 'artiste.html#q=' + encodeURIComponent(name);
  }

  // ---------- Fiche d'identité : une ligne par information, dans un ordre fixe ----------
  function idRow(order, lab, val, rest) {
    if (!val) return;
    var d = h('div'); d.style.order = order; d.appendChild(h('dt', {}, lab)); d.appendChild(h('dd', {}, val)); if (rest) d.appendChild(h('small', {}, rest));
    el('art-id').appendChild(d); show('art-id-box');
  }
  function wd(ids, props) {
    return fetch('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&origin=*&languages=' + S.lang + '%7Cen&props=' + props + '&ids=' + encodeURIComponent(ids))
      .then(function (r) { return r.json(); }).then(function (d) { return d.entities || {}; });
  }
  function claim(e, prop) {
    var c = e && e.claims && e.claims[prop]; c = c && (c.filter(function (x) { return x.rank === 'preferred'; })[0] || c[0]);
    return c && c.mainsnak && c.mainsnak.datavalue ? c.mainsnak.datavalue.value : null;
  }
  function wdDate(v) {
    var m = v && v.time ? /^\+(\d{4})-(\d{2})-(\d{2})/.exec(v.time) : null; if (!m) return null;
    var full = v.precision >= 11;
    return { y: +m[1], full: full, d: full ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null, txt: full ? S.longDate(m[1] + '-' + m[2] + '-' + m[3]) : m[1] };
  }
  function years(a, b) {
    if (!a.full || !(b instanceof Date)) return (b instanceof Date ? b.getUTCFullYear() : b.y) - a.y;
    var n = b.getUTCFullYear() - a.d.getUTCFullYear(); if (b.getUTCMonth() < a.d.getUTCMonth() || (b.getUTCMonth() === a.d.getUTCMonth() && b.getUTCDate() < a.d.getUTCDate())) n--; return n;
  }
  var wdLabel = function (e) { return (e && e.labels && ((e.labels[S.lang] && e.labels[S.lang].value) || (e.labels.en && e.labels.en.value))) || ''; };
  function identite(titre) {
    fetch('https://' + S.lang + '.wikipedia.org/w/api.php?action=query&prop=pageprops&ppprop=wikibase_item&format=json&origin=*&titles=' + encodeURIComponent(titre))
      .then(function (r) { return r.json(); })
      .then(function (d) { var pg = d.query && d.query.pages, k = pg && Object.keys(pg)[0], q = k && pg[k].pageprops && pg[k].pageprops.wikibase_item; if (!/^Q\d+$/.test(q || '')) throw 0; return wd(q, 'claims').then(function (e) { return e[q]; }); })
      .then(function (e) {
        var born = wdDate(claim(e, 'P569')), died = wdDate(claim(e, 'P570')), formed = wdDate(claim(e, 'P571')), ended = wdDate(claim(e, 'P576'));
        if (born) idRow(1, T('Naissance'), born.txt, died ? '' : T(born.full ? '{0} ans' : 'environ {0} ans', years(born, new Date())));
        if (died) idRow(3, T('Décès'), died.txt, born ? T(born.full && died.full ? 'à {0} ans' : 'à environ {0} ans', years(born, died.full ? died.d : died)) : '');
        if (!born && formed) idRow(1, T('Formation'), formed.txt, ended ? '' : T('il y a {0} ans', years(formed, new Date())));
        if (!born && ended) idRow(3, T('Séparation'), ended.txt, '');
        var place = claim(e, 'P19') || claim(e, 'P740'), nat = claim(e, 'P27') || claim(e, 'P495');
        var lab = born ? T('Pays de naissance') : T('Pays d’origine');
        if (place && place.id) return wd(place.id, 'claims%7Clabels').then(function (pl) {
          var x = pl[place.id], c = claim(x, 'P17'), ville = wdLabel(x);
          if (!c || !c.id) { idRow(2, T('Lieu de naissance'), ville, ''); return; }
          return wd(c.id, 'labels').then(function (cc) { idRow(2, lab, wdLabel(cc[c.id]), born ? '' : ville); });
        });
        if (nat && nat.id) return wd(nat.id, 'labels').then(function (cc) { idRow(2, born ? T('Nationalité') : lab, wdLabel(cc[nat.id]), ''); });
      }).catch(function () {});
  }

  // ---------- Quel artiste ? ----------
  var hash = ''; try { hash = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  var it = null, name = '';
  if (hash.indexOf('q=') === 0) name = hash.slice(2).trim().slice(0, 80);
  else if (hash) for (var i = 0; i < A.length; i++) if (A[i][0] === hash) { it = { a: A[i], i: i }; break; }
  if (!it && name) for (var j = 0; j < A.length; j++) if (nk(A[j][1]) === nk(name)) { it = { a: A[j], i: j }; break; }
  window.addEventListener('hashchange', function () { location.reload(); });
  if (!it && !name) { show('art-empty'); el('art-head').hidden = true; return; }
  if (it) name = it.a[1];

  el('art-name').textContent = name; document.title = name + ' | ' + T('Le streaming musical en chiffres');
  el('art-rank').textContent = it ? T('N° {0} des artistes les plus écoutés sur Spotify', fr(it.i + 1)) : T('Hors des {0} artistes les plus écoutés sur Spotify', fr(A.length));
  var links = el('art-links');
  function addLink(href, text) { if (https(href)) { links.appendChild(link(href, text)); links.hidden = false; } }
  if (it && it.a[0]) addLink('https://open.spotify.com/artist/' + encodeURIComponent(it.a[0]), 'Spotify');

  // ---------- Présence dans les classements du jour ----------
  (function () {
    if (!LIVE) return;
    var NAMES = { spotify_monde: T('Spotify Monde'), spotify_france: 'Spotify France', apple_monde: T('Apple Music Monde'), apple_france: 'Apple Music France', deezer_monde: T('Deezer Monde') };
    var ul = el('art-charts'), k = nk(name), n = 0;
    Object.keys(NAMES).forEach(function (key) {
      var c = LIVE.classements[key]; if (!c) return;
      var hits = c.liste.filter(function (r) { return (' ' + nk(r[2]) + ' ').indexOf(' ' + k + ' ') >= 0; });
      if (!hits.length) return;
      var li = h('li'); li.appendChild(h('b', {}, NAMES[key])); li.appendChild(document.createTextNode(' ' + T('n° {0} avec {1}', hits[0][0], hits[0][3]) + (hits.length > 1 ? ' ' + T(hits.length > 2 ? 'et {0} autres titres' : 'et {0} autre titre', hits.length - 1) : '')));
      ul.appendChild(li); n++;
    });
    el('art-charts-title').textContent = n ? T('Dans les classements du jour') : T('Aucun titre dans les classements du jour suivis ici.');
    show('art-charts-box');
  })();

  // ---------- Spotify ----------
  if (it) (function () {
    var a = it.a; show('sec-spotify');
    card('art-key', T('Écoutes sur Spotify'), listens(a[2]), T('cumulées, tous titres'));
    card('sp-cards', T('Écoutes cumulées'), listens(a[2]), T('tous titres confondus'));
    kcard('sp-cards', T('Écoutes par jour'), fr(a[3], 2), 'M', '', T('dernière journée mesurée'));
    card('sp-cards', T('En artiste principal'), listens(a[4] || 0), T('{0} % du total', fr((a[4] || 0) / a[2] * 100, 0)));
    card('sp-cards', T('En invité'), listens(a[6] || 0), T('{0} % du total', fr((a[6] || 0) / a[2] * 100, 0)));
    // Répartition : seul, en collaboration, en invité
    var solo = a[5] || 0, collab = Math.max(0, (a[4] || 0) - solo), feat = a[6] || 0, tot = solo + collab + feat || 1, bar = el('sp-split');
    [[T('Seul'), solo, 'var(--c1)'], [T('En collaboration'), collab, 'var(--c2)'], [T('En invité'), feat, 'var(--muted)']].forEach(function (p) {
      if (!p[1]) return;
      var seg = h('i'); seg.style.flex = (p[1] / tot * 100) + ' 1 0'; seg.style.background = p[2]; bar.appendChild(seg);
      var lg = h('span'), dot = h('i'); dot.style.background = p[2]; lg.appendChild(dot); lg.appendChild(document.createTextNode(p[0] + ' ' + fr(p[1] / tot * 100, 0) + ' %')); el('sp-split-legend').appendChild(lg);
    });
    function titres(list, source) {
      var shown = 15;
      function draw() {
        fill('tb-sp-titres', list.slice(0, shown), function (t, i) {
          var cell = h('span'); cell.appendChild(https(t[4] ? 'https://open.spotify.com/track/' + t[4] : '') ? link('https://open.spotify.com/track/' + encodeURIComponent(t[4]), t[0]) : document.createTextNode(t[0]));
          if (t[3]) { cell.appendChild(document.createTextNode(' ')); cell.appendChild(h('span', { class: 'tag' }, T('invité'))); }
          return [[i + 1, 1], [cell], [big(t[1]), 1], [t[2] == null ? 'n. c.' : fr(t[2]), 1]];
        });
        el('sp-more').hidden = shown >= list.length;
      }
      el('sp-more').onclick = function () { shown = list.length; draw(); };
      draw(); el('sp-note').textContent = source; show('sp-titres-box');
    }
    function fallback() {
      var k = nk(name), list = (LIVE.titres || []).filter(function (t) { return (' ' + nk(t[0]) + ' ').indexOf(' ' + k + ' ') >= 0; }).map(function (t) { return [t[1], t[2], t[3], 0, '']; });
      if (list.length) titres(list, T('Titres de l’artiste présents parmi les 500 plus écoutés de Spotify. Le détail complet de cet artiste sera collecté lors d’une prochaine mise à jour.'));
      else { el('sp-note').textContent = T('Le détail titre par titre de cet artiste sera collecté lors d’une prochaine mise à jour (100 nouveaux artistes par jour).'); }
    }
    if (LIVE.fiches && LIVE.fiches.indexOf(a[0]) >= 0 && /^[A-Za-z0-9]+$/.test(a[0])) {
      var sc = document.createElement('script'); sc.src = 'data/artistes/' + a[0] + '.js';
      sc.onload = function () {
        var f = window.STREAMING_ARTISTE; if (!f || f.id !== a[0]) return fallback();
        titres(f.titres, T('Les {0} titres les plus écoutés de l’artiste, mis à jour le {1}.', f.titres.length, S.longDate(f.maj)));
        if (f.albums && f.albums.length) { fill('tb-sp-albums', f.albums.slice(0, 15), function (t, i) { return [[i + 1, 1], [t[0]], [big(t[1]), 1], [t[2] == null ? 'n. c.' : fr(t[2]), 1]]; }); show('sp-albums-box'); }
        if (f.videos && f.videos.length) { fill('tb-yt', f.videos, function (v, i) { return [[i + 1, 1], [v[0]], [big(v[1]), 1], [v[2] == null ? 'n. c.' : fr(v[2]), 1], [v[3] || '', 1]]; }); show('yt-box'); show('sec-youtube'); }
      };
      sc.onerror = fallback; document.head.appendChild(sc);
    } else fallback();
  })();

  // ---------- Carte du monde : où l'artiste est écouté ----------
  if (it && S.carteArtiste) (function () {
    var draw = function () { return S.carteArtiste('ag', it.a[0]); };
    if (draw()) { show('sec-geo'); S.redraws.push(draw); if (S.CUM && S.CUM.a[it.a[0]]) { var c = S.CUM.a[it.a[0]], sum = 0; Object.keys(c).forEach(function (k) { sum += c[k] * 1000; }); card('art-key', T('Écoutes classées par pays'), big(sum), T('cumul des top 200 de {0} pays', Object.keys(c).length)); } }
  })();

  // ---------- YouTube ----------
  (function () {
    var list = (LIVE && LIVE.youtube) || [], k = nk(name);
    for (var i = 0; i < list.length; i++) if (nk(list[i][0]) === k) {
      var y = list[i]; show('sec-youtube');
      card('art-key', T('Vues sur YouTube'), listens(y[1]), T('cumulées, clips officiels'));
      card('yt-cards', T('Vues cumulées'), listens(y[1]), T('sur les clips de l’artiste'));
      kcard('yt-cards', T('Rang sur YouTube'), T('n° {0}', fr(i + 1)), '', '', T('parmi les artistes les plus vus'));
      kcard('yt-cards', T('Vidéos à plus de 100 M de vues'), fr(y[2] || 0), '', '', '');
      break;
    }
  })();

  // ---------- Deezer (en direct) : profil, titres, discographie, artistes proches ----------
  deezer('search/artist?limit=5&q=' + encodeURIComponent(name), function (d) {
    var a = d && d.data && d.data.filter(function (x) { return nk(x.name) === nk(name); })[0] || (d && d.data && d.data[0] && same(d.data[0].name, name) ? d.data[0] : null);
    show('sec-deezer');
    if (!a) { el('dz-note').textContent = d ? T('Aucun profil Deezer ne correspond à ce nom.') : T('Deezer ne répond pas pour le moment : profil, discographie et artistes proches ne peuvent pas être affichés.'); return; }
    if (https(a.picture_xl || a.picture_big)) { var im = h('img', { src: a.picture_xl || a.picture_big, alt: T('Photo de {0}', a.name) }); im.addEventListener('error', function () { el('a-photo').hidden = true; }); el('a-photo').replaceChildren(im); show('a-photo'); }
    addLink(a.link, 'Deezer');
    kcard('art-key', T('Fans sur Deezer'), big(a.nb_fan || 0).replace(/ (Md|M|B)$/, ''), (a.nb_fan || 0) >= 1e6 ? 'M' : '', '', T('abonnés au profil, à ce jour'));
    kcard('dz-cards', 'Fans', fr(a.nb_fan || 0), '', '', T('abonnés au profil de l’artiste'));
    kcard('dz-cards', T('Sorties au catalogue'), fr(a.nb_album || 0), '', '', T('albums, EP et singles'));
    el('dz-note').textContent = T('Deezer ne publie pas de nombre d’écoutes. Chiffres lus en direct.');
    var id = encodeURIComponent(a.id);
    deezer('artist/' + id + '/top?limit=10', function (t) {
      if (!t || !t.data || !t.data.length) return;
      fill('tb-dz', t.data, function (tr, i) {
        var m = Math.floor((tr.duration || 0) / 60), s2 = ('0' + ((tr.duration || 0) % 60)).slice(-2);
        return [[i + 1, 1], [S.withThumb(cover(tr.album && tr.album.cover_small, tr.title, 40), https(tr.link) ? link(tr.link, tr.title) : tr.title)], [(tr.album && tr.album.title) || ''], [m + ':' + s2, 1]];
      });
      show('dz-box');
    });
    deezer('artist/' + id + '/albums?limit=300', function (al) {
      if (!al || !al.data || !al.data.length) return;
      var TYPES = { album: 'Album', ep: 'EP', single: 'Single', compile: 'Compilation' }, SORTIE = T('Sortie');
      var list = al.data.filter(function (x) { return x.title; }).sort(function (x, y) { return String(y.release_date || '').localeCompare(String(x.release_date || '')); });
      var count = function (t) { return list.filter(function (x) { return x.record_type === t; }).length; };
      var years = list.map(function (x) { return year(x.release_date); }).filter(Boolean), firstY = years.length ? years[years.length - 1] : '', lastR = list[0];
      show('sec-disco');
      // Premières sorties connues, pour la fiche d'identité
      var datees = list.filter(function (x) { return year(x.release_date); }), anciens = datees.slice().reverse();
      var pa = anciens.filter(function (x) { return x.record_type === 'album'; })[0], pt = anciens.filter(function (x) { return x.record_type !== 'album' && x.record_type !== 'compile'; })[0];
      if (pt) idRow(4, T('Premier titre'), pt.title, S.longDate(String(pt.release_date)) + ' · ' + T('selon Deezer'));
      if (pa) idRow(5, T('Premier album'), pa.title, S.longDate(String(pa.release_date)) + ' · ' + T('selon Deezer'));
      kcard('di-cards', 'Albums', fr(count('album')), '', '', ''); kcard('di-cards', 'EP', fr(count('ep')), '', '', ''); kcard('di-cards', 'Singles', fr(count('single')), '', '', '');
      if (firstY) kcard('di-cards', T('Première sortie'), firstY, '', '', T('la plus ancienne au catalogue Deezer'));
      if (lastR) { kcard('di-cards', T('Dernière sortie'), lastR.title, '', '', (TYPES[lastR.record_type] || SORTIE) + ' · ' + S.longDate(String(lastR.release_date || ''))); el('di-cards').lastChild.querySelector('.val').className = 'val txt'; }
      // Sorties par année
      var by = {}; list.forEach(function (x) { var y = year(x.release_date); if (!y) return; by[y] = by[y] || { annee: y, album: 0, ep: 0, single: 0 }; var t = x.record_type === 'album' || x.record_type === 'ep' ? x.record_type : 'single'; by[y][t]++; });
      var rows = Object.keys(by).sort().map(function (y) { return by[y]; });
      if (rows.length > 1) {
        var drawY = function () { S.drawBars('ch-years', rows, 'annee', [
          { name: 'Albums', color: '--c1', get: function (r) { return r.album; } }, { name: 'EP', color: '--c2', get: function (r) { return r.ep; } }, { name: T('Singles et autres'), color: '--muted', get: function (r) { return r.single; } }
        ], T('sorties'), T('Nombre de sorties de l’artiste par année'), 0); };
        show('di-chart'); drawY(); S.redraws.push(drawY);
      }
      var filter = 'tous', shown = 24, grid = el('di-grid');
      function draw() {
        var sel = list.filter(function (x) { return filter === 'tous' || x.record_type === filter; });
        grid.replaceChildren();
        sel.slice(0, shown).forEach(function (x) {
          var c = h(https(x.link) ? 'a' : 'div', https(x.link) ? { href: x.link, target: '_blank', rel: 'noopener', class: 'disc' } : { class: 'disc' });
          c.appendChild(cover(x.cover_medium, x.title, 0)); c.appendChild(h('b', {}, x.title));
          c.appendChild(h('small', {}, (TYPES[x.record_type] || SORTIE) + (year(x.release_date) ? ' · ' + year(x.release_date) : ''))); grid.appendChild(c);
        });
        el('di-count').textContent = T(sel.length > 1 ? '{0} sorties' : '{0} sortie', fr(sel.length)) + (sel.length > shown ? T(', {0} affichées', shown) : '');
        el('di-more').hidden = shown >= sel.length;
        document.querySelectorAll('[data-disc]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-disc') === filter ? 'true' : 'false'); });
      }
      document.querySelectorAll('[data-disc]').forEach(function (b) { b.addEventListener('click', function () { filter = b.getAttribute('data-disc'); shown = 24; draw(); }); });
      el('di-more').addEventListener('click', function () { shown += 48; draw(); });
      draw();
    });
    deezer('artist/' + id + '/related?limit=12', function (r) {
      if (!r || !r.data || !r.data.length) return;
      var box = el('rel');
      r.data.forEach(function (x) {
        var l = h('a', { href: pageFor(x.name), class: 'relitem' }), t = cover(x.picture_medium, x.name, 96); t.classList.add('round');
        l.appendChild(t); l.appendChild(h('b', {}, x.name)); l.appendChild(h('small', {}, T('{0} fans Deezer', fr(x.nb_fan || 0)))); box.appendChild(l);
      });
      show('sec-related');
    });
  });

  // ---------- Apple Music (en direct, catalogue iTunes) ----------
  jsonp('https://itunes.apple.com/search?entity=musicArtist&limit=5&country=' + (EN ? 'us' : 'fr') + '&term=' + encodeURIComponent(name), function (d) {
    var a = d && d.results && (d.results.filter(function (x) { return nk(x.artistName) === nk(name); })[0] || (d.results[0] && same(d.results[0].artistName, name) ? d.results[0] : null));
    if (!a) return;
    show('sec-apple'); addLink(a.artistLinkUrl, 'Apple Music');
    if (a.primaryGenreName) { el('art-genre').textContent = a.primaryGenreName; show('art-genre'); kcard('ap-cards', 'Genre', a.primaryGenreName, '', '', T('selon le catalogue Apple')); el('ap-cards').lastChild.querySelector('.val').className = 'val txt'; }
    jsonp('https://itunes.apple.com/lookup?entity=album&limit=200&country=' + (EN ? 'us' : 'fr') + '&id=' + encodeURIComponent(a.artistId), function (r) {
      var al = ((r && r.results) || []).filter(function (x) { return x.wrapperType === 'collection'; }).sort(function (x, y) { return String(y.releaseDate || '').localeCompare(String(x.releaseDate || '')); });
      if (!al.length) return;
      var tracks = al.reduce(function (s, x) { return s + (x.trackCount || 0); }, 0);
      kcard('ap-cards', T('Sorties au catalogue'), fr(al.length), '', '', T('albums, EP et singles en France'));
      kcard('ap-cards', T('Pistes au total'), fr(tracks), '', '', T('sur l’ensemble de ces sorties'));
      kcard('ap-cards', T('Dernière sortie'), year(al[0].releaseDate), '', '', al[0].collectionName || '');
      var grid = el('ap-grid');
      al.slice(0, 12).forEach(function (x) {
        var c = h(https(x.collectionViewUrl) ? 'a' : 'div', https(x.collectionViewUrl) ? { href: x.collectionViewUrl, target: '_blank', rel: 'noopener', class: 'disc' } : { class: 'disc' });
        c.appendChild(cover(String(x.artworkUrl100 || '').replace('100x100bb', '300x300bb'), x.collectionName, 0)); c.appendChild(h('b', {}, x.collectionName || ''));
        c.appendChild(h('small', {}, T((x.trackCount || 0) > 1 ? '{0} pistes' : '{0} piste', fr(x.trackCount || 0)) + (year(x.releaseDate) ? ' · ' + year(x.releaseDate) : ''))); grid.appendChild(c);
      });
      show('ap-box');
    });
  });
  el('ap-note').textContent = T('Apple ne publie ni écoutes ni abonnés par artiste : seul le catalogue est visible. Chiffres lus en direct.');

  // ---------- Biographie (Wikipédia, en direct) ----------
  var wikiTitle = '';
  if (window.fetch) fetch('https://' + S.lang + '.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=5&srsearch=' + encodeURIComponent(name))
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var hit = ((d.query && d.query.search) || []).filter(function (x) { return same(x.title.replace(/\s*\(.*\)$/, ''), name); })[0];
      if (!hit) return null;
      wikiTitle = hit.title;
      return fetch('https://' + S.lang + '.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(hit.title.replace(/ /g, '_'))).then(function (r) { return r.json(); });
    })
    .then(function (s) {
      if (!s || s.type === 'disambiguation' || !s.extract) return;
      if (!/chant|rappeu|musici|groupe|artiste|composit|disc-jockey|\bDJ\b|auteur|interprète|producteur|guitar|pianist|singer|rapper|music|band|artist|compos|songwriter|producer/i.test((s.description || '') + ' ' + s.extract)) return;
      identite(wikiTitle);
      el('art-bio').textContent = s.extract.length > 620 ? s.extract.slice(0, 600).replace(/\s+\S*$/, '') + '…' : s.extract; show('art-bio');
      var src = el('art-bio-src'); src.appendChild(document.createTextNode(T('Texte : '))); var u = s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page;
      if (https(u)) src.appendChild(link(u, T('Wikipédia'))); else src.appendChild(document.createTextNode(T('Wikipédia')));
      src.appendChild(document.createTextNode(T(', licence CC BY-SA.'))); show('art-bio-src'); addLink(u, T('Wikipédia'));
    }).catch(function () {});
})();
