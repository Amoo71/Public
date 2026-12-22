const C = 'elli-4';
const SHELL = ['./', 'style.css', 'app.js', 'coop.js', 'peerjs.min.js', 'qrcode.js', 'games.json', 'relay.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(slacking|elli)-/.test(n) && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => e.waitUntil(caches.open(C).then(async c => { for (const u of e.data) if (new URL(u).origin === location.origin && !(await c.match(u))) await c.add(u); })));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL('./', location).pathname;
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(scope)) return;
  if (u.pathname.includes('/ruffle/')) return e.respondWith(caches.match(e.request).then(h => h || fetch(e.request)));
  // Seite und Code immer frisch, Cache nur ohne Netz
  e.respondWith(fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' })).then(r => { if (r.ok && !u.search) { const k = r.clone(); caches.open(C).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(h => h || Response.error())));
});
