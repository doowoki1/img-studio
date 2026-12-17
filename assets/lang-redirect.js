/* ImgFeather language auto-redirect.
   First visit to a Korean (default) page: Japanese browsers go to /ja/,
   English browsers go to /en/, Korean stays. Clicking a language link
   stores the choice in localStorage and auto-redirect never overrides it. */
(function () {
  'use strict';
  var KEY = 'imf-lang-pref';
  var SUPPORTED = { ko: true, en: true, ja: true };

  function storedPref() {
    try {
      var v = window.localStorage.getItem(KEY);
      return SUPPORTED[v] ? v : null;
    } catch (e) { return null; }
  }

  // Remember a manual language choice (header switcher and footer links).
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[hreflang]') : null;
    if (!a) return;
    var lang = String(a.getAttribute('hreflang') || '').toLowerCase().split('-')[0];
    if (!SUPPORTED[lang]) return;
    try { window.localStorage.setItem(KEY, lang); } catch (err) { /* private mode */ }
  }, true);

  // Only auto-redirect from the default (Korean) pages.
  var path = window.location.pathname;
  if (/(^|\/)(en|ja)(\/|$)/.test(path)) return;

  // A stored manual choice always wins.
  if (storedPref()) return;

  // Never redirect crawlers / automation (keeps SEO indexing on hreflang).
  var ua = String(window.navigator.userAgent || '');
  if (window.navigator.webdriver || /bot|crawl|spider|slurp|bingpreview|facebookexternalhit/i.test(ua)) return;

  // First supported language in the browser's preference list decides.
  var langs = (window.navigator.languages && window.navigator.languages.length)
    ? window.navigator.languages
    : [window.navigator.language || ''];
  var target = null;
  for (var i = 0; i < langs.length; i++) {
    var primary = String(langs[i] || '').toLowerCase().split('-')[0];
    if (SUPPORTED[primary]) { target = primary; break; }
  }
  if (!target || target === 'ko') return;

  // Preserve the current page, query and hash: /compress.html -> /ja/compress.html
  var dir = path.slice(0, path.lastIndexOf('/') + 1);
  var file = path.slice(path.lastIndexOf('/') + 1);
  var dest = dir + target + '/' + file + window.location.search + window.location.hash;
  window.location.replace(dest);
})();
