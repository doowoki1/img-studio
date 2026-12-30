/* ImgFeather Service Worker — HTML: network-first (cache fallback offline) · assets: stale-while-revalidate */
const CACHE = 'imgfeather-v2';
const CORE = ['/', '/index.html', '/assets/style.css', '/assets/lang-redirect.js', '/assets/enhance.js', '/assets/i18n-static.js', '/assets/i18n.js', '/assets/common.js', '/assets/nav.js', '/manifest.webmanifest', '/favicon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate' || u.pathname.endsWith('.html') || u.pathname.endsWith('/')) {
    e.respondWith(fetch(e.request).then(r => {
      if (r && r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('/index.html'))));
  } else {
    e.respondWith(caches.match(e.request).then(cached => {
      const net = fetch(e.request).then(r => {
        if (r && r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
        return r;
      }).catch(() => cached);
      if (cached) { e.waitUntil(net.catch(() => {})); return cached; }
      return net;
    }));
  }
});
