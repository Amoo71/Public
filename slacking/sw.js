const C = 'elli-18', IMG = 'covers-1', PLAYER = 'player-1';
const SHELL = ['./', 'app.bin', 'sync.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(slacking|elli)-/.test(n) && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => e.waitUntil(caches.open(PLAYER).then(async c => { for (const u of e.data) if (new URL(u).origin === location.origin && !(await c.match(u))) await c.add(u); })));
async function picture(url) {   // Titelbilder: einmal laden, danach immer sofort vom Geraet
  const c = await caches.open(IMG), h = await c.match(url); if (h) return h;
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' }); if (r.ok) { c.put(url, r.clone()).catch(() => {}); if (Math.random() < .02) c.keys().then(k => { for (const x of k.slice(0, Math.max(0, k.length - 900))) c.delete(x); }); } return r;
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), scope = new URL('./', location).pathname;
  if (q.method !== 'GET') return;
  if (u.host === 'wsrv.nl') return e.respondWith(picture(q.url));
  if (u.origin !== location.origin || !u.pathname.startsWith(scope)) return;
  if (u.pathname.startsWith(scope + 'ruffle/')) return e.respondWith(caches.open(PLAYER).then(async c => { const h = await c.match(q.url); if (h) return h; const r = await fetch(q); if (r.ok) c.put(q.url, r.clone()).catch(() => {}); return r; }));   // bleibt bei Updates liegen, 14 MB
  // Alles kommt aus dem Paket dieser Version: startet sofort, und alte und neue Dateien mischen sich nie
  e.respondWith(caches.open(C).then(c => c.match(q, { ignoreSearch: q.mode === 'navigate' })).then(h => h || fetch(q)));
});
