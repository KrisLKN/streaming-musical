// Langue du site : français par défaut, anglais sur demande (bouton du menu ou ?lang=en).
// Le dictionnaire est dans assets/en.js ; les clés sont les textes français.
(function () {
  'use strict';
  var lang = 'fr', D = window.STREAMING_EN || {};
  try {
    var m = /[?&]lang=(fr|en)\b/.exec(location.search);
    if (m) { lang = m[1]; localStorage.setItem('langue', lang); } else lang = localStorage.getItem('langue') || 'fr';
  } catch (e) {}
  if (lang !== 'en') lang = 'fr';
  var has = function (k) { return Object.prototype.hasOwnProperty.call(D, k); };
  function T(t) {
    var a = arguments, out = lang === 'en' && has(t) ? D[t] : t;
    return a.length > 1 ? out.replace(/\{(\d)\}/g, function (_, i) { return a[+i + 1]; }) : out;
  }
  window.I18N = { lang: lang, T: T };
  document.documentElement.lang = lang;
  var key = function (t) { return t.replace(/\s+/g, ' ').trim(); };

  if (lang === 'en') {
    var walk = function (node) {
      if (node.nodeType === 3) {
        var k = key(node.nodeValue);
        if (k && has(k)) node.nodeValue = node.nodeValue.replace(/^(\s*)[\s\S]*?(\s*)$/, function (_, a, b) { return a + D[k] + b; });
        return;
      }
      if (node.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(node.tagName)) return;
      ['aria-label', 'placeholder', 'title', 'alt'].forEach(function (at) { var v = node.getAttribute(at); if (v && has(key(v))) node.setAttribute(at, D[key(v)]); });
      // Un bloc contenant des balises (lien, retour à la ligne, emphase) se traduit d'un seul tenant.
      if (node.children.length && node.innerHTML.length < 2500) { var hk = key(node.innerHTML); if (has(hk)) { node.innerHTML = D[hk]; return; } }
      for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
    };
    walk(document.body);
    if (has(key(document.title))) document.title = D[key(document.title)];
    var md = document.querySelector('meta[name="description"]');
    if (md && has(key(md.content))) md.content = D[key(md.content)];
  }

  // Bouton de changement de langue dans le menu
  var nav = document.querySelector('.nav .in');
  if (nav) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'l lang';
    b.textContent = lang === 'en' ? 'FR' : 'EN';
    b.setAttribute('aria-label', lang === 'en' ? 'Passer le site en français' : 'Switch the site to English');
    b.addEventListener('click', function () {
      var next = lang === 'en' ? 'fr' : 'en', ok = true;
      try { localStorage.setItem('langue', next); } catch (e) { ok = false; }
      var qs = location.search.replace(/([?&])lang=(fr|en)(&|$)/, '$1').replace(/[?&]$/, '');
      if (!ok) qs += (qs ? '&' : '?') + 'lang=' + next;
      if (qs === location.search) location.reload(); else location.href = location.pathname + qs + location.hash;
    });
    nav.appendChild(b);
  }
})();
