const C = 'elli-6', IMG = 'covers-1';
const SHELL = ['./', 'style.css', 'app.js', 'coop.js', 'peerjs.min.js', 'qrcode.js', 'games.json', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(slacking|elli)-/.test(n) && n !== C).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => e.waitUntil(caches.open(C).then(async c => { for (const u of e.data) if (new URL(u).origin === location.origin && !(await c.match(u))) await c.add(u); })));
async function picture(url) {   // Titelbilder: einmal laden, danach immer sofort vom Geraet
  const c = await caches.open(IMG), h = await c.match(url); if (h) return h;
  const r = await fetch(url, { mode: 'cors', credentials: 'omit' }); if (r.ok) c.put(url, r.clone()).catch(() => {}); return r;
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), scope = new URL('./', location).pathname;
  if (q.method !== 'GET') return;
  if (u.host === 'wsrv.nl') return e.respondWith(picture(q.url));
  if (u.origin !== location.origin || !u.pathname.startsWith(scope)) return;
  if (u.pathname.endsWith('/relay.json')) return;
  // Alles kommt aus dem Paket dieser Version: startet sofort, und alte und neue Dateien mischen sich nie
  e.respondWith(caches.open(C).then(c => c.match(q, { ignoreSearch: q.mode === 'navigate' })).then(h => h || fetch(q)));
});
