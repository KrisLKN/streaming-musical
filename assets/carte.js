// Cartes du monde : écoutes Spotify pays par pays, pour un pays ou pour un artiste.
// Carte schématique, un carré par pays, dessinée sans fond de carte externe.
(function () {
  'use strict';
  var S = window.SD;
  if (!S) return;
  var GEO = window.STREAMING_GEO || null, CUM = window.STREAMING_CUMUL || null, LIVE = S.LIVE;
  var h = S.h, el = S.el, fr = S.fr, T = S.T, norm = S.norm;
  // Position de chaque pays sur la grille : colonne, ligne
  var GRID = {
    is: [12, 1], no: [16, 1], se: [17, 1], fi: [18, 1],
    ca: [3, 2], ie: [12, 2], gb: [13, 2], dk: [16, 2], ee: [18, 2], ru: [20, 2],
    us: [3, 3], nl: [14, 3], de: [15, 3], pl: [16, 3], lt: [17, 3], lv: [18, 3], by: [19, 3],
    mx: [3, 4], be: [14, 4], lu: [15, 4], cz: [16, 4], sk: [17, 4], ua: [18, 4], kz: [21, 4], mn: [24, 4],
    gt: [3, 5], hn: [4, 5], do: [7, 5], fr: [13, 5], ch: [14, 5], at: [15, 5], hu: [16, 5], ro: [17, 5], cn: [24, 5], kr: [26, 5], jp: [27, 5],
    sv: [3, 6], ni: [4, 6], pt: [11, 6], es: [12, 6], it: [15, 6], bg: [17, 6], tr: [18, 6],
    cr: [4, 7], pa: [5, 7], ma: [12, 7], dz: [13, 7], mt: [15, 7], gr: [17, 7], cy: [18, 7], il: [19, 7], iq: [20, 7], ir: [21, 7], pk: [22, 7], hk: [25, 7], tw: [26, 7],
    co: [6, 8], ve: [7, 8], ly: [15, 8], eg: [18, 8], sa: [19, 8], ae: [20, 8], in: [23, 8], th: [24, 8], vn: [25, 8], ph: [27, 8],
    ec: [5, 9], br: [7, 9], sn: [11, 9], ml: [13, 9], sd: [18, 9], my: [24, 9],
    pe: [5, 10], bo: [6, 10], py: [7, 10], gh: [13, 10], ng: [14, 10], et: [19, 10], sg: [24, 10],
    cl: [5, 11], ar: [6, 11], uy: [7, 11], cd: [16, 11], ke: [19, 11], id: [25, 11],
    ao: [15, 12], tz: [19, 12],
    mz: [18, 13], au: [27, 13],
    za: [16, 14], nz: [28, 14]
  };
  var names = null; try { names = new Intl.DisplayNames([S.lang], { type: 'region' }); } catch (e) {}
  function pays(code) { try { return names.of(code.toUpperCase()) || code.toUpperCase(); } catch (e) { return code.toUpperCase(); } }
  var big = function (n) { return n >= 1e9 ? fr(n / 1e9, 2) + ' ' + T('Md') : n >= 1e6 ? fr(n / 1e6, 1) + ' M' : fr(Math.round(n)); };
  var pct = function (v) { return fr(v, v < 10 ? 2 : 1) + ' %'; };
  var liveIds = {}; if (LIVE) LIVE.artistes.forEach(function (a) { liveIds[a[0]] = a[1]; });
  function lien(id, nom) { return 'artiste.html#' + (liveIds[id] ? encodeURIComponent(id) : 'q=' + encodeURIComponent(nom)); }
  function nomDe(id) { return liveIds[id] || (GEO && GEO.artistes[id] && GEO.artistes[id][0]) || ''; }

  // ---------- Carte ----------
  // o : { values: {code: nombre}, fmt, label, picked, onPick(code), lines(code) }
  function carte(box, o) {
    box.replaceChildren(); box.classList.add('chart');
    var vals = o.values || {}, max = 0, n = 0;
    Object.keys(GRID).forEach(function (c) { if (vals[c] > 0) { n++; if (vals[c] > max) max = vals[c]; } });
    var sc = h('div', { class: 'mapscroll' }), map = h('div', { class: 'map', role: 'group', 'aria-label': o.label || '' });
    var tip = S.tooltip(box);
    Object.keys(GRID).forEach(function (c) {
      var v = vals[c], on = v > 0, t = h(on && o.onPick ? 'button' : 'div', { class: 'tile' + (on ? '' : ' off') + (o.picked === c ? ' sel' : '') }, c.toUpperCase());
      if (on && o.onPick) { t.setAttribute('type', 'button'); t.addEventListener('click', function () { o.onPick(c); }); }
      t.style.gridColumn = GRID[c][0]; t.style.gridRow = GRID[c][1];
      if (on) { var p = Math.round(14 + 86 * Math.sqrt(v / max)); t.style.setProperty('--p', p + '%'); if (p > 58) t.classList.add('hi'); }
      t.setAttribute('aria-label', pays(c) + ' : ' + (on ? o.fmt(v) : T('pas de données')));
      t.addEventListener('pointermove', function (e) { tip.show(e, pays(c), on ? (o.lines ? o.lines(c) : [o.fmt(v)]) : [T('Pas de données pour ce pays')]); });
      t.addEventListener('pointerleave', tip.hide);
      map.appendChild(t);
    });
    sc.appendChild(map); box.appendChild(sc);
    var lg = h('div', { class: 'maplegend' });
    lg.appendChild(h('span', {}, T('moins'))); lg.appendChild(h('i')); lg.appendChild(h('span', {}, T('plus : {0}', max ? o.fmt(max) : '0')));
    lg.appendChild(h('span', { class: 'cnt' }, T('{0} pays', n)));
    box.appendChild(lg);
  }

  // ---------- Un artiste, pays par pays ----------
  // Éléments attendus : p-cards, p-tabs (boutons data-geo), p-map, p-top, p-note
  function carteArtiste(p, id) {
    var g = GEO && GEO.artistes[id] ? GEO.artistes[id][1] : null, c = CUM && CUM.a[id] ? CUM.a[id] : null;
    if (!g && !c) return false;
    var M = { cumul: {}, jour: {}, part: {} }, jourTot = 0, date = '';
    if (c) Object.keys(c).forEach(function (k) { M.cumul[k] = c[k] * 1000; });
    if (g) Object.keys(g).forEach(function (k) { M.jour[k] = g[k][0]; jourTot += g[k][0]; var py = GEO.pays[k]; if (py) { M.part[k] = g[k][0] / py.s * 100; if (py.d > date) date = py.d; } });
    var FMT = { cumul: big, jour: big, part: pct };
    var NOTE = {
      cumul: T('Écoutes accumulées par ses titres pendant leurs jours de présence dans le top 200 quotidien de chaque pays. Les écoutes faites hors classement ne sont pas comptées : le vrai total est plus élevé.'),
      jour: T('Écoutes du {0} de ses titres présents dans le top 200 de chaque pays.', S.longDate(date)),
      part: T('Part de ses titres dans les écoutes du top 200 de chaque pays, le {0}.', S.longDate(date))
    };
    var tri = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }); };
    var cards = el(p + '-cards'); cards.replaceChildren();
    var tc = tri(M.cumul), tj = tri(M.jour), sum = 0; tc.forEach(function (k) { sum += M.cumul[k]; });
    function txt(lab, val, rest) { S.kcard(p + '-cards', lab, val, '', '', rest); cards.lastChild.querySelector('.val').className = 'val txt'; }
    if (tc.length) { txt(T('Premier pays, en cumul'), pays(tc[0]), T('{0} d’écoutes classées', big(M.cumul[tc[0]]))); S.kcard(p + '-cards', T('Pays où l’artiste s’est classé'), fr(tc.length), '', '', T('{0} d’écoutes classées au total', big(sum))); }
    if (tj.length) { txt(T('Premier pays aujourd’hui'), pays(tj[0]), T('{0} écoutes sur la journée', big(M.jour[tj[0]]))); S.kcard(p + '-cards', T('Pays où l’artiste est classé aujourd’hui'), fr(tj.length), '', '', T('{0} écoutes sur la journée', big(jourTot))); }
    else S.kcard(p + '-cards', T('Pays où l’artiste est classé aujourd’hui'), '0', '', '', T('aucun titre dans un top 200 du jour'));
    var mode = tc.length ? 'cumul' : 'jour';
    function draw() {
      var vals = M[mode], order = tri(vals);
      document.querySelectorAll('#' + p + '-tabs [data-geo]').forEach(function (b) { var k = b.getAttribute('data-geo'); b.setAttribute('aria-pressed', k === mode ? 'true' : 'false'); b.hidden = !Object.keys(M[k]).length; });
      carte(el(p + '-map'), { values: vals, fmt: FMT[mode], label: T('Carte du monde des écoutes de l’artiste par pays'), lines: function (k) {
        var l = []; if (M.cumul[k]) l.push(T('Cumul classé : {0}', big(M.cumul[k]))); if (M.jour[k]) { l.push(T('Écoutes du jour : {0}', big(M.jour[k]))); l.push(T('Part du top 200 : {0}', pct(M.part[k]))); l.push(T('Meilleur rang du jour : n° {0}', g[k][1])); } return l;
      } });
      if (order.length) S.drawH(p + '-top', order.slice(0, 10).map(function (k) { return { n: pays(k), v: vals[k] }; }), 'n', 'v', FMT[mode]); else el(p + '-top').replaceChildren();
      el(p + '-note').textContent = NOTE[mode];
    }
    document.querySelectorAll('#' + p + '-tabs [data-geo]').forEach(function (b) { b.onclick = function () { mode = b.getAttribute('data-geo'); draw(); }; });
    draw();
    return true;
  }

  // ---------- Un pays : ses titres et ses artistes du jour ----------
  var parPays = null;
  function artistesDuPays(code) {
    if (!parPays) { parPays = {}; Object.keys(GEO.artistes).forEach(function (id) { var a = GEO.artistes[id]; Object.keys(a[1]).forEach(function (k) { (parPays[k] || (parPays[k] = [])).push([id, a[0], a[1][k][0]]); }); }); Object.keys(parPays).forEach(function (k) { parPays[k].sort(function (x, y) { return y[2] - x[2]; }); }); }
    return parPays[code] || [];
  }
  // Éléments attendus : p-map, p-title, p-date, tableau tb-p, p-arts
  function cartePays(p, depart) {
    if (!GEO || !el(p + '-map')) return;
    var vals = {}; Object.keys(GEO.pays).forEach(function (k) { vals[k] = GEO.pays[k].s; });
    var cur = GEO.pays[depart] ? depart : GEO.pays.fr ? 'fr' : Object.keys(GEO.pays)[0];
    function draw() {
      var py = GEO.pays[cur];
      carte(el(p + '-map'), { values: vals, fmt: big, picked: cur, label: T('Carte du monde des écoutes du top 200 Spotify par pays'), onPick: function (k) { cur = k; draw(); },
        lines: function (k) { var q = GEO.pays[k]; return [T('Top 200 : {0} écoutes', big(q.s)), T('N° 1 : {0}', q.top[0][1] + ', ' + q.top[0][0])]; } });
      el(p + '-title').textContent = pays(cur);
      el(p + '-date').textContent = T('Classement Spotify du {0} · {1} écoutes dans le top 200', S.longDate(py.d), big(py.s));
      if (el('tb-' + p)) S.fill('tb-' + p, py.top, function (r, i) { return [[i + 1, 1], [S.withThumb(S.trkThumb(r[0], r[1], 38), r[1])], [r[0]], [fr(r[2]), 1]]; });
      if (el(p + '-arts')) S.drawH(p + '-arts', artistesDuPays(cur).slice(0, 10).map(function (a) { return { n: a[1], v: a[2], node: S.withThumb(S.artThumb(a[1], 28), h('a', { href: lien(a[0], a[1]), class: 'linkbtn' }, a[1])) }; }), 'n', 'v', big);
    }
    draw(); S.redraws.push(draw);
  }

  S.carte = carte; S.carteArtiste = carteArtiste; S.cartePays = cartePays; S.pays = pays; S.GEO = GEO; S.CUM = CUM;

  var h0 = ''; try { h0 = decodeURIComponent(location.hash.slice(1)); } catch (e) {}
  cartePays('pm', /^[a-z]{2}$/.test(h0) ? h0 : S.lang === 'en' ? 'us' : 'fr');

  // ---------- Page Marché : carte simple ----------
  if (el('home-map') && GEO) (function () {
    var vals = {}; Object.keys(GEO.pays).forEach(function (k) { vals[k] = GEO.pays[k].s; });
    carte(el('home-map'), { values: vals, fmt: big, label: T('Carte du monde des écoutes du top 200 Spotify par pays'), onPick: function (k) { location.href = 'cartes.html#' + k; },
      lines: function (k) { var q = GEO.pays[k]; return [T('Top 200 : {0} écoutes', big(q.s)), T('N° 1 : {0}', q.top[0][1] + ', ' + q.top[0][0])]; } });
    var top = Object.keys(vals).sort(function (a, b) { return vals[b] - vals[a]; }).slice(0, 10);
    S.drawH('home-top', top.map(function (k) { return { n: pays(k), v: vals[k] }; }), 'n', 'v', big);
  })();

  // ---------- Page Cartes ----------
  if (el('geo-kpis') && GEO) (function () {
    var codes = Object.keys(GEO.pays), tot = 0, date = '';
    codes.forEach(function (k) { tot += GEO.pays[k].s; if (GEO.pays[k].d > date) date = GEO.pays[k].d; });
    var first = codes.slice().sort(function (a, b) { return GEO.pays[b].s - GEO.pays[a].s; });
    // Artistes : nombre de pays, écoutes du jour, premier pays
    var arts = Object.keys(GEO.artistes).map(function (id) {
      var a = GEO.artistes[id], ks = Object.keys(a[1]), s = 0, best = ks[0];
      ks.forEach(function (k) { s += a[1][k][0]; if (a[1][k][0] > a[1][best][0]) best = k; });
      return { id: id, nom: a[0], n: ks.length, s: s, best: best, k: norm(a[0]) };
    });
    var inter = arts.slice().sort(function (a, b) { return b.n - a.n || b.s - a.s; });
    S.kcard('geo-kpis', T('Pays suivis'), fr(codes.length), '', '', T('classement Spotify du {0}', S.longDate(date)));
    S.kcard('geo-kpis', T('Écoutes des top 200 réunis'), fr(tot / 1e6, 0), 'M', '', T('sur une seule journée'));
    S.kcard('geo-kpis', T('Premier pays'), pays(first[0]), '', '', T('{0} écoutes dans son top 200', big(GEO.pays[first[0]].s)));
    S.kcard('geo-kpis', T('Artiste le plus international'), inter[0].nom, '', '', T('classé dans {0} pays le même jour', inter[0].n));
    [2, 3].forEach(function (i) { el('geo-kpis').children[i].querySelector('.val').className = 'val txt'; });

    S.fill('tb-leaders', first, function (k) { var q = GEO.pays[k]; return [[pays(k)], [S.withThumb(S.trkThumb(q.top[0][0], q.top[0][1], 36), q.top[0][1])], [q.top[0][0]], [fr(q.top[0][2]), 1], [big(q.s), 1]]; });
    S.fill('tb-inter', inter.slice(0, 30), function (a, i) {
      return [[i + 1, 1], [S.withThumb(S.artThumb(a.nom, 36), h('a', { href: lien(a.id, a.nom), class: 'linkbtn' }, a.nom))], [fr(a.n), 1], [big(a.s), 1], [pays(a.best)]];
    });

    // Recherche d'un artiste
    var q = el('gq'), sugg = el('gsugg'), index = arts.slice().sort(function (a, b) { return b.s - a.s; });
    if (CUM && LIVE) { var seen = {}; index.forEach(function (a) { seen[a.id] = 1; }); LIVE.artistes.forEach(function (a) { if (!seen[a[0]] && CUM.a[a[0]]) index.push({ id: a[0], nom: a[1], n: 0, s: 0, k: norm(a[1]) }); }); }
    function choisir(a) {
      sugg.replaceChildren(); q.value = '';
      var t = el('ga-name'); t.replaceChildren(S.withThumb(S.artThumb(a.nom, 54), h('a', { href: lien(a.id, a.nom) }, a.nom)));
      carteArtiste('ga', a.id);
      try { history.replaceState(null, '', '#a=' + encodeURIComponent(a.id)); } catch (e) {}
    }
    function chercher() {
      var t = norm(q.value.trim()), res = []; sugg.replaceChildren();
      if (!t) return res;
      for (var i = 0; i < index.length && res.length < 8; i++) if (index[i].k.indexOf(t) === 0) res.push(index[i]);
      for (var j = 0; j < index.length && res.length < 8; j++) if (index[j].k.indexOf(t) > 0) res.push(index[j]);
      res.forEach(function (a) {
        var b = h('button', { type: 'button' }); b.appendChild(S.withThumb(S.artThumb(a.nom, 34), a.nom)); b.appendChild(h('small', {}, a.n ? T('classé dans {0} pays aujourd’hui', a.n) : T('historique par pays')));
        b.addEventListener('click', function () { choisir(a); }); var li = h('li'); li.appendChild(b); sugg.appendChild(li);
      });
      if (!res.length) sugg.appendChild(h('li', { class: 'none' }, T('Aucun artiste de ce nom n’est entré dans le classement quotidien d’un pays suivi.')));
      return res;
    }
    q.addEventListener('input', chercher);
    el('gsearch').addEventListener('submit', function (e) { e.preventDefault(); var r = chercher(); if (r.length) choisir(r[0]); });
    var dep = /^a=/.test(h0) ? index.filter(function (a) { return a.id === h0.slice(2); })[0] : null;
    choisir(dep || index[0]);
    S.redraws.push(function () { var id = /^#a=/.test(location.hash) ? decodeURIComponent(location.hash.slice(3)) : index[0].id; carteArtiste('ga', id); });
  })();
})();
