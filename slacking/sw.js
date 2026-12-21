const C = 'slacking-8';
const SHELL = ['./', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'games.json', 'peerjs.min.js', 'qrcode.js', 'jsQR.js', 'coop.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('slacking-8') && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => e.waitUntil(caches.open(C).then(async c => {
  for (const u of e.data) if (new URL(u).origin === location.origin && !(await c.match(u))) await c.add(u);
})));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const store = r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; };
  e.respondWith(u.pathname.includes('/ruffle/')
    ? caches.match(e.request).then(h => h || fetch(e.request).then(store))
    : fetch(e.request).then(store).catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || Response.error())));
});
