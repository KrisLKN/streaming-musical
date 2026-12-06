// Le streaming musical en chiffres : script commun à toutes les pages, sans dépendance.
(function () {
  'use strict';
  var CSV = window.STREAMING_CSV || {}, LIVE = window.STREAMING_LIVE || null;
  var NS = 'http://www.w3.org/2000/svg', CUR = null, redraws = [];
  var I = window.I18N || { lang: 'fr', T: function (t) { var a = arguments; return t.replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }); } };
  var T = I.T, LOC = I.lang === 'en' ? 'en-US' : 'fr-FR';

  // ---------- Outils ----------
  var fr = function (n, d) { return Number(n).toLocaleString(LOC, { maximumFractionDigits: d == null ? 2 : d }); };
  var sign = function (n) { return (n > 0 ? '+' : '') + fr(n, 1) + ' %'; };
  // Écoutes exprimées en millions dans les données Kworb
  var listens = function (m) { return m >= 1000 ? fr(m / 1000, 1) + ' ' + T('Md') : fr(m, 1) + ' M'; };
  var norm = function (t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var el = function (id) { return document.getElementById(id); };
  // Images : photos d'artistes et pochettes servies par Deezer, repérées par leur identifiant
  var IMG = (LIVE && LIVE.images) || { a: {}, t: {} };
  var first = function (a) { return a.split(/,| & | feat\.? | x /i)[0].trim(); };
  var tkey = function (a, t) { return norm(first(a)).trim() + '|' + norm(t.replace(/\s*[(\[].*$/, '')).trim(); };
  function dzUrl(kind, id, px) { return 'https://cdn-images.dzcdn.net/images/' + kind + '/' + id + '/' + px + 'x' + px + '-000000-80-0-0.jpg'; }
  function thumb(kind, id, label, size, round) {
    var sp = h('span', { class: 'thumb' + (round ? ' round' : '') });
    if (size) { sp.style.width = sp.style.height = size + 'px'; sp.style.fontSize = Math.round(size * 0.42) + 'px'; }
    sp.appendChild(h('i', {}, (String(label || '?').trim().charAt(0) || '?').toUpperCase()));
    if (id && /^[a-f0-9]+$/.test(id)) {
      var im = h('img', { src: dzUrl(kind, id, !size || size > 130 ? 500 : size > 60 ? 250 : 120), alt: '', loading: 'lazy' });
      im.addEventListener('error', function () { im.remove(); }); sp.appendChild(im);
    }
    return sp;
  }
  function artThumb(name, size) { return thumb('artist', IMG.a[norm(name).trim()], name, size, true); }
  function trkThumb(artist, title, size) { return thumb('cover', IMG.t[tkey(artist, title)], title, size, false); }
  function withThumb(t, node) { var w = h('span', { class: 'withthumb' }); w.appendChild(t); w.appendChild(node instanceof Node ? node : h('span', {}, node)); return w; }
  function parse(name) {
    if (!CSV[name]) return [];
    var lines = CSV[name].split(/\r?\n/), head = lines.shift().split(',');
    return lines.map(function (l) { var c = l.split(','), o = {}; head.forEach(function (k, i) { o[k] = c[i] === undefined ? '' : c[i]; }); return o; });
  }
  function h(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function s(tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function css(name) { return getComputedStyle(CUR || document.documentElement).getPropertyValue(name).trim(); }
  function longDate(iso) {
    var d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
    return isNaN(d) ? '' : d.toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  function tooltip(box) {
    var t = h('div', { class: 'tip' }); t.hidden = true; box.appendChild(t);
    return {
      show: function (evt, title, lines) {
        t.replaceChildren(h('b', {}, title)); lines.forEach(function (l) { t.appendChild(h('div', {}, l)); });
        t.hidden = false;
        var b = box.getBoundingClientRect(), x = evt.clientX - b.left + 14, y = evt.clientY - b.top + 14;
        if (x + t.offsetWidth > b.width) x = Math.max(0, evt.clientX - b.left - t.offsetWidth - 14);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide: function () { t.hidden = true; }
    };
  }
  function legend(box, items) {
    var l = h('div', { class: 'legend' });
    items.forEach(function (it) { var sp = h('span'), i = h('i'); i.style.background = it[1]; sp.appendChild(i); sp.appendChild(document.createTextNode(it[0])); l.appendChild(sp); });
    box.appendChild(l);
  }
  function niceMax(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function yAxis(svg, max, m, W, H) {
    for (var i = 0; i <= 4; i++) {
      var v = max * i / 4, y = H - m.b - (H - m.b - m.t) * i / 4;
      svg.appendChild(s('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, stroke: css('--grid') }));
      svg.appendChild(s('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end' }, fr(v)));
    }
  }
  function kcard(target, lab, val, unit, chg, rest) {
    var card = h('div', { class: 'card kpi' }); card.appendChild(h('div', { class: 'lab' }, lab));
    var v = h('div', { class: 'val' }, val + ' '); v.appendChild(h('small', {}, T(unit))); card.appendChild(v);
    var c = h('div', { class: 'chg' }); if (chg) c.appendChild(h('span', { class: chg.charAt(0) === '-' ? 'down' : 'up' }, chg));
    c.appendChild(document.createTextNode(rest || '')); card.appendChild(c); el(target).appendChild(card);
  }
  function fill(id, rows, cells) {
    var tb = document.querySelector('#' + id + ' tbody'); tb.replaceChildren();
    rows.forEach(function (r, i) {
      var tr = h('tr');
      cells(r, i).forEach(function (c) { var td = h('td', c[1] ? { class: c[1] === 1 ? 'n' : c[1] } : {}); if (c[0] instanceof Node) td.appendChild(c[0]); else td.textContent = typeof c[0] === 'string' ? T(c[0]) : c[0]; tr.appendChild(td); });
      tb.appendChild(tr);
    });
  }
  // Barres horizontales en HTML
  function drawH(id, rows, lab, val, fmt, highlight) {
    var box = el(id); box.replaceChildren(); CUR = box;
    var wrap = h('div', { class: 'hbar', role: 'img', 'aria-label': rows.map(function (r) { return T(String(r[lab])) + ' ' + fmt(r[val]); }).join(', ') });
    var max = Math.max.apply(null, rows.map(function (r) { return +r[val]; }));
    rows.forEach(function (r) {
      if (r.node) { var lc = h('div'); lc.appendChild(r.node); wrap.appendChild(lc); } else wrap.appendChild(h('div', {}, T(String(r[lab]))));
      var tr = h('div', { class: 'track' }), b = h('div', { class: 'bar' + (highlight && r[lab] !== highlight ? ' ctx' : '') });
      b.style.width = (+r[val] / max * 100) + '%'; tr.appendChild(b); wrap.appendChild(tr);
      wrap.appendChild(h('div', { class: 'num' }, fmt(r[val])));
    });
    box.appendChild(wrap);
  }
  // Barres verticales (empilées ou simples)
  function drawBars(id, rows, xKey, parts, unit, label, dec) {
    var box = el(id); box.replaceChildren(); CUR = box;
    if (parts.length > 1) legend(box, parts.map(function (p) { return [p.name, css(p.color)]; }));
    var W = Math.max(280, box.clientWidth), H = 280, m = { t: 20, r: 8, b: 28, l: 44 };
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': label });
    var tot = function (r) { return parts.reduce(function (a, p) { return a + p.get(r); }, 0); };
    var max = niceMax(Math.max.apply(null, rows.map(tot)));
    var step = (W - m.l - m.r) / rows.length, bw = Math.min(46, step * 0.7);
    var Y = function (v) { return H - m.b - (H - m.b - m.t) * v / max; };
    yAxis(svg, max, m, W, H);
    box.appendChild(svg);
    var tip = tooltip(box), every = step < 38 ? 2 : 1;
    rows.forEach(function (r, i) {
      var cx = m.l + step * (i + 0.5), acc = 0, g = s('g');
      parts.forEach(function (p, pi) {
        var v = p.get(r), y1 = Y(acc + v), hgt = Y(acc) - y1 - (pi < parts.length - 1 ? 1.5 : 0);
        g.appendChild(s('rect', { x: cx - bw / 2, y: y1, width: bw, height: Math.max(0, hgt), fill: css(p.color), rx: 2 })); acc += v;
      });
      if ((rows.length - 1 - i) % every === 0) {
        svg.appendChild(s('text', { x: cx, y: H - 8, 'text-anchor': 'middle' }, r[xKey]));
        var t = s('text', { x: cx, y: Y(acc) - 5, 'text-anchor': 'middle' }, fr(acc, dec)); t.style.fill = css('--fg'); svg.appendChild(t);
      }
      g.addEventListener('pointermove', function (e) {
        var lines = parts.map(function (p) { return p.name + ' : ' + fr(p.get(r)) + ' ' + unit; });
        if (parts.length > 1) lines.push(T('Total : {0}', fr(acc) + ' ' + unit));
        tip.show(e, r[xKey], lines);
      });
      g.addEventListener('pointerleave', tip.hide);
      svg.appendChild(g);
    });
  }

  window.SD = { LIVE: LIVE, IMG: IMG, fr: fr, sign: sign, listens: listens, norm: norm, el: el, h: h, kcard: kcard, fill: fill, thumb: thumb, artThumb: artThumb, trkThumb: trkThumb, withThumb: withThumb, drawBars: drawBars, drawH: drawH, longDate: longDate, redraws: redraws, T: T, lang: I.lang, loc: LOC, tooltip: tooltip, parse: parse };

  // ---------- Date de mise à jour ----------
  document.querySelectorAll('[data-maj]').forEach(function (e) {
    e.textContent = LIVE ? T('Écoutes mises à jour le {0}', longDate(LIVE.maj)) : T('Données d’écoute indisponibles');
  });

  // ---------- Images décoratives : collages et bandeau d'artistes ----------
  if (LIVE) {
    document.querySelectorAll('[data-collage]').forEach(function (box) {
      var kind = box.getAttribute('data-collage'), items = [];
      if (kind === 'artists') LIVE.artistes.slice(0, 40).forEach(function (a) { var id = IMG.a[norm(a[1]).trim()]; if (id && items.length < 4) items.push(['artist', id, a[1]]); });
      else LIVE.classements.spotify_monde.liste.slice(0, 30).forEach(function (r) { var id = IMG.t[tkey(r[2], r[3])]; if (id && items.length < 4 && !items.some(function (x) { return x[1] === id; })) items.push(['cover', id, r[3] + ', ' + r[2]]); });
      items.forEach(function (it) { var f = h('figure'); f.appendChild(thumb(it[0], it[1], it[2], 0, false)); f.appendChild(h('figcaption', {}, it[2])); box.appendChild(f); });
      if (!items.length) box.hidden = true;
    });
    var strip = el('strip');
    if (strip) {
      var row = h('div', { class: 'row' }), list = LIVE.artistes.slice(0, 60).filter(function (a) { return IMG.a[norm(a[1]).trim()]; }).slice(0, 16);
      list.concat(list).forEach(function (a, i) {
        var l = h('a', { href: 'artiste.html#' + encodeURIComponent(a[0]) }); if (i >= list.length) { l.setAttribute('aria-hidden', 'true'); l.setAttribute('tabindex', '-1'); }
        l.appendChild(artThumb(a[1], 84)); l.appendChild(h('b', {}, a[1])); l.appendChild(h('small', {}, T('{0} d’écoutes', listens(a[2])))); row.appendChild(l);
      });
      strip.appendChild(row);
    }
  }

  // ---------- Page Marché ----------
  if (el('gkpis')) (function () {
    var G = {}; parse('marche_mondial').forEach(function (r) { G[r.id] = +r.valeur; });
    var FRA = {}; parse('france_snep').forEach(function (r) { FRA[r.id] = +r.valeur; });
    var shares = parse('parts_marche'), subs = parse('abonnes_plateformes');
    var leader = shares.filter(function (r) { return r.service.indexOf('Autres') !== 0; }).sort(function (a, b) { return b.part - a.part; })[0];
    el('lead').textContent = T('En 2025, la musique enregistrée a rapporté {0} milliards de dollars dans le monde, dont {1} % grâce au streaming. {2} millions de personnes paient un abonnement, et {3} % d’entre elles sont chez {4}.', fr(G.revenu, 1), fr(G.part_streaming, 1), fr(G.abonnes_midia, 1), fr(leader.part, 1), leader.service);
    kcard('gkpis', T('Revenus mondiaux de la musique'), fr(G.revenu, 1), 'Md$', sign(G.croissance), T(' en 2025 · IFPI'));
    kcard('gkpis', T('Part du streaming'), fr(G.part_streaming, 1), '%', '', T('des revenus mondiaux en 2025 · IFPI'));
    kcard('gkpis', T('Abonnés payants dans le monde'), fr(G.abonnes_midia, 1), 'M', sign(G.croissance_abonnes), T(' en 2025 · MIDiA'));
    kcard('gkpis', T('Part du numéro un, {0}', leader.service), fr(leader.part, 1), '%', '', T('des abonnés payants · fin 2025 · MIDiA'));
    kcard('fr', T('Chiffre d’affaires 2025'), fr(FRA.ca), 'M€', sign(FRA.croissance), T(' sur un an'));
    kcard('fr', T('Abonnements payants'), fr(FRA.abonnements, 1), 'M', '', T('contre {0} M en 2024', fr(FRA.abonnements_2024, 1)));
    kcard('fr', T('Part du streaming'), fr(FRA.part_streaming, 1), '%', '', T('du chiffre d’affaires'));
    kcard('fr', T('Écoutes en streaming'), fr(FRA.ecoutes), 'Md', '', T('dont {0} Md par des abonnés payants', fr(FRA.ecoutes_payantes)));
    fill('tb-listed', subs, function (r) { return [[r.plateforme], [fr(r.abonnes_m, 1), 1], [r.periode_abonnes], [r.ca === '' ? 'non publié séparément' : fr(r.ca) + ' ' + T(r.unite_ca), 1], [r.var_ca === '' ? 'n. c.' : sign(+r.var_ca), 1]]; });
    fill('tb-markets', parse('marches_top10'), function (r) { return [[r.rang, 1], [r.pays], [r.croissance === '' ? 'n. c.' : sign(+r.croissance), 1]]; });
    fill('tb-prices', parse('prix_france'), function (r) { return [[r.plateforme], [(+r.prix).toLocaleString(LOC, { minimumFractionDigits: 2 }) + ' €', 1], [r.catalogue], [r.qualite]]; });
    var pct = function (v) { return fr(v, 1) + ' %'; };
    drawH('ch-share', shares, 'service', 'part', pct, leader.service);
    drawH('ch-subs', subs, 'plateforme', 'abonnes_m', function (v) { return fr(v, 1) + ' M'; });
    drawH('ch-regions', parse('marche_regions'), 'region', 'croissance', function (v) { return '+' + fr(v, 1) + ' %'; });
    drawH('ch-pay', parse('remuneration_par_ecoute'), 'plateforme', 'pour_1000', function (v) { return fr(v, 1) + ' $'; });
  })();

  // ---------- Page Spotify ----------
  if (el('kpis')) (function () {
    var kpi = parse('kpi_t3_2026'), K = {}; kpi.forEach(function (r) { K[r.id] = r; });
    var users = parse('utilisateurs_trimestriels'), rev = parse('revenus_annuels');
    [['mau', T('Utilisateurs actifs mensuels'), 'M'], ['subs', T('Abonnés Premium'), 'M'], ['rev', T('Chiffre d’affaires'), 'M€'],
     ['gm', T('Taux de marge brute'), '%'], ['opinc', T('Résultat opérationnel'), 'M€'], ['fcf', T('Trésorerie disponible générée'), 'M€']].forEach(function (c) {
      var r = K[c[0]], val = c[2] === '%' ? (+r.t3_2026).toLocaleString(LOC, { minimumFractionDigits: 1 }) : fr(r.t3_2026);
      var d = +r.t3_2026 - +r.t3_2025;
      kcard('kpis', c[1], val, c[2], r.var_an !== '' ? ((+r.var_an > 0 ? '+' : '') + fr(+r.var_an) + ' %') : ((d > 0 ? '+' : '') + fr(d, 1) + ' pt'), T(' sur un an · T3 2026'));
    });
    fill('tb-kpi', kpi, function (r) {
      var n = +r.var_an, ev = r.var_an === '' ? 'n. c.' : h('span', { class: n >= 0 ? 'up' : 'down' }, (n > 0 ? '+' : '') + fr(n) + ' %');
      return [[r.indicateur], [r.unite], [fr(r.t3_2025), 1], [fr(r.t2_2026), 1], [fr(r.t3_2026), 1], [ev, 1]];
    });
    var R = {}; parse('redevances_2025').forEach(function (r) { R[r.id] = +r.valeur; });
    kcard('roy', T('Versé à l’industrie en 2025'), T('plus de {0}', fr(R.total)), 'Md$', '', T('près de {0} Md$ depuis la création', fr(R.cumul)));
    kcard('roy', T('Artistes à 100 000 $ ou plus'), T('plus de {0}', fr(R.a100k)), '', '', T('générés sur Spotify seul en 2025'));
    kcard('roy', T('Artistes à plus d’un million $'), T('plus de {0}', fr(R.a1m)), '', '', T('générés sur Spotify seul en 2025'));
    kcard('roy', T('Le 100 000ᵉ artiste'), T('plus de {0}', fr(R.rang100k)), '$', '', T('générés en 2025, par rang de revenus'));

    function drawUsers() {
      var box = el('ch-users'); box.replaceChildren(); CUR = box;
      var series = [['mau', T('Utilisateurs actifs mensuels'), css('--c1')], ['abonnes', T('Abonnés Premium'), css('--c2')]];
      legend(box, series.map(function (x) { return [x[1], x[2]]; }));
      var W = Math.max(280, box.clientWidth), H = 300, m = { t: 12, r: 44, b: 28, l: 44 };
      var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': T('Utilisateurs actifs mensuels et abonnés Premium de Spotify par trimestre, en millions') });
      var max = niceMax(Math.max.apply(null, users.map(function (r) { return +r.mau; })));
      var X = function (i) { return m.l + (W - m.l - m.r) * i / (users.length - 1); };
      var Y = function (v) { return H - m.b - (H - m.b - m.t) * v / max; };
      yAxis(svg, max, m, W, H);
      users.forEach(function (r, i) { if (r.trimestre.indexOf('T1') === 0) svg.appendChild(s('text', { x: X(i), y: H - 8, 'text-anchor': 'middle' }, r.trimestre.slice(3))); });
      var guide = s('line', { y1: m.t, y2: H - m.b, stroke: css('--muted'), 'stroke-dasharray': '3 3', visibility: 'hidden' }); svg.appendChild(guide);
      series.forEach(function (se) {
        svg.appendChild(s('polyline', { points: users.map(function (r, i) { return X(i) + ',' + Y(+r[se[0]]); }).join(' '), fill: 'none', stroke: se[2], 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
        var last = users[users.length - 1];
        svg.appendChild(s('circle', { cx: X(users.length - 1), cy: Y(+last[se[0]]), r: 4, fill: se[2] }));
        var t = s('text', { x: X(users.length - 1) + 8, y: Y(+last[se[0]]) + 4 }, fr(last[se[0]])); t.style.fill = css('--fg'); t.style.fontWeight = '600'; svg.appendChild(t);
      });
      box.appendChild(svg);
      var tip = tooltip(box);
      svg.addEventListener('pointermove', function (e) {
        var b = svg.getBoundingClientRect(), px = (e.clientX - b.left) * W / b.width;
        var i = Math.max(0, Math.min(users.length - 1, Math.round((px - m.l) / (W - m.l - m.r) * (users.length - 1)))), r = users[i];
        guide.setAttribute('x1', X(i)); guide.setAttribute('x2', X(i)); guide.setAttribute('visibility', 'visible');
        tip.show(e, I.lang === 'en' ? r.trimestre.replace(/^T/, 'Q') : r.trimestre, [T('Utilisateurs actifs : {0} M', fr(r.mau)), T('Abonnés Premium : {0} M', fr(r.abonnes)), T('Part payante : {0} %', fr(r.abonnes / r.mau * 100, 1))]);
      });
      svg.addEventListener('pointerleave', function () { tip.hide(); guide.setAttribute('visibility', 'hidden'); });
    }
    function draw() {
      drawUsers();
      drawBars('ch-rev', rev, 'annee', [
        { name: 'Premium', color: '--c1', get: function (r) { return +(r.total - r.publicite).toFixed(3); } },
        { name: T('Publicité'), color: '--c2', get: function (r) { return +r.publicite; } }
      ], T('Md€'), T('Chiffre d’affaires annuel de Spotify en milliards d’euros, Premium et publicité'), 1);
      drawBars('ch-staff', parse('effectifs'), 'annee', [{ name: T('Salariés'), color: '--c1', get: function (r) { return +r.salaries; } }], '', T('Nombre de salariés de Spotify par année'), 0);
      drawH('ch-traffic', parse('trafic_pays'), 'pays', 'part', function (v) { return fr(v, 1) + ' %'; });
      if (LIVE) drawH('ch-artists', LIVE.artistes.slice(0, 15).map(function (a) { return { n: a[1], v: a[2], node: withThumb(artThumb(a[1], 30), a[1]) }; }), 'n', 'v', listens);
    }
    if (LIVE) fill('tb-songs', LIVE.titres.slice(0, 15), function (t, i) { return [[i + 1, 1], [withThumb(trkThumb(t[0], t[1], 38), t[1])], [t[0]], [fr(t[2] / 1e9, 2) + ' ' + T('Md'), 1]]; });
    draw(); redraws.push(draw);
  })();

  // ---------- Page Artistes ----------
  if (el('q') && LIVE) (function () {
    var A = LIVE.artistes, index = A.map(function (a, i) { return { a: a, i: i, n: norm(a[1]) }; });
    var q = el('q'), sugg = el('sugg'), shown = 0;
    var YT = {}; (LIVE.youtube || []).forEach(function (y, i) { YT[norm(y[0])] = { v: y[1], n: y[2], rank: i + 1 }; });
    function find(text) {
      var t = norm(text.trim()), st = [], inc = [];
      if (!t) return [];
      for (var k = 0; k < index.length && st.length < 8; k++) { var n = index[k].n; if (n.indexOf(t) === 0) st.push(index[k]); else if (inc.length < 8 && n.indexOf(t) > 0) inc.push(index[k]); }
      return st.concat(inc).slice(0, 8);
    }
    function suggest() {
      var res = find(q.value); sugg.replaceChildren();
      res.forEach(function (it) {
        var b = h('button', { type: 'button' }); b.appendChild(withThumb(artThumb(it.a[1], 34), it.a[1])); b.appendChild(h('small', {}, T('{0} d’écoutes', listens(it.a[2]))));
        b.addEventListener('click', function () { show(it); });
        var li = h('li'); li.appendChild(b); sugg.appendChild(li);
      });
      if (q.value.trim() && !res.length) {
        var li = h('li', { class: 'none' }, T('Aucun résultat parmi les {0} artistes les plus écoutés. Appuyez sur Entrée pour ouvrir sa fiche avec les données Deezer et Apple Music.', fr(A.length))); sugg.appendChild(li);
      }
      return res;
    }
    function show(it) { location.href = 'artiste.html#' + encodeURIComponent(it.a[0]); }
    function deezerOnly(text) { location.href = 'artiste.html#q=' + encodeURIComponent(text); }
    q.addEventListener('input', suggest);
    el('search').addEventListener('submit', function (e) { e.preventDefault(); var res = suggest(); if (res.length) show(res[0]); else if (q.value.trim()) deezerOnly(q.value.trim()); });
    function more() {
      var tb = document.querySelector('#tb-artists tbody');
      index.slice(shown, shown + 50).forEach(function (it) {
        var tr = h('tr'), b = h('a', { href: 'artiste.html#' + encodeURIComponent(it.a[0]), class: 'linkbtn' }, it.a[1]);
        var td = h('td'); td.appendChild(withThumb(artThumb(it.a[1], 38), b));
        tr.appendChild(h('td', { class: 'n' }, it.i + 1)); tr.appendChild(td);
        var yt = YT[it.n]; tr.appendChild(h('td', { class: 'n' }, listens(it.a[2]))); tr.appendChild(h('td', { class: 'n' }, yt ? listens(yt.v) : T('n. c.'))); tr.appendChild(h('td', { class: 'n' }, fr(it.a[3], 2) + ' M'));
        tr.appendChild(h('td', { class: 'n' }, fr((it.a[6] || 0) / it.a[2] * 100, 0) + ' %')); tb.appendChild(tr);
      });
      shown += 50; el('more').hidden = shown >= index.length;
    }
    el('more').addEventListener('click', more); more();
    el('count').textContent = fr(A.length);
  })();

  // ---------- Page Classements ----------
  if (el('tb-chart') && LIVE) (function () {
    var C = LIVE.classements, mv = function (m) {
      if (m === '=') return h('span', { class: 'muted' }, '=');
      if (/^\+/.test(m)) return h('span', { class: 'up' }, '▲ ' + m.slice(1));
      if (/^-/.test(m)) return h('span', { class: 'down' }, '▼ ' + m.slice(1));
      return h('span', { class: 'tag' }, m === 'NEW' ? T('nouveau') : m === 'RE' ? T('retour') : m);
    };
    var NAMES = { spotify_monde: T('Spotify · Monde'), spotify_france: 'Spotify · France', apple_monde: T('Apple Music · Monde'), apple_france: 'Apple Music · France', deezer_monde: T('Deezer · Monde') };
    function pick(key) {
      var c = C[key], L = c.liste, has = function (k) { return L.some(function (r) { return r[k] != null; }); };
      document.querySelectorAll('[data-chart]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-chart') === key ? 'true' : 'false'); });
      el('chart-date').textContent = NAMES[key] + ' · ' + T(key.indexOf('spotify') === 0 ? 'classement du {0}' : 'relevé le {0}', longDate(c.date));
      el('c-cards').replaceChildren();
      [T('Numéro un'), T('Numéro deux'), T('Numéro trois')].forEach(function (lab, i) { if (L[i]) { kcard('c-cards', lab, L[i][3], '', '', L[i][2]); var cd = el('c-cards').lastChild; cd.querySelector('.val').className = 'val txt'; cd.classList.add('podium'); cd.insertBefore(trkThumb(L[i][2], L[i][3], 0), cd.firstChild); } });
      if (has(6)) kcard('c-cards', T('Écoutes du numéro un'), fr(L[0][6] / 1e6, 2), 'M', '', T('sur la journée'));
      var t = el('tb-chart'); t.classList.toggle('no-streams', !has(6)); t.classList.toggle('no-days', !has(4)); t.classList.toggle('no-move', !L.some(function (r) { return r[1]; }));
      el('chart-note').hidden = has(6);
      fill('tb-chart', L.slice(0, 50), function (r) { return [[r[0], 1], [r[1] ? mv(r[1]) : '', 'n'], [withThumb(trkThumb(r[2], r[3], 40), r[3])], [r[2]], [r[6] == null ? 'n. c.' : fr(r[6]), 1], [r[7] == null ? 'n. c.' : fr(r[7] / 1e6, 1) + ' M', 1], [r[4] == null ? 'n. c.' : fr(r[4]), 1]]; });
    }
    document.querySelectorAll('[data-chart]').forEach(function (b) { b.addEventListener('click', function () { pick(b.getAttribute('data-chart')); }); });
    pick('spotify_monde');
    fill('tb-alltime', LIVE.titres.slice(0, 50), function (t, i) { return [[i + 1, 1], [withThumb(trkThumb(t[0], t[1], 40), t[1])], [t[0]], [fr(t[2] / 1e9, 2) + ' ' + T('Md'), 1], [fr(t[3] / 1e6, 2) + ' M', 1]]; });
  })();

  var to; window.addEventListener('resize', function () { clearTimeout(to); to = setTimeout(function () { redraws.forEach(function (f) { f(); }); }, 150); });
})();
