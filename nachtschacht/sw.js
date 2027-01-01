/* Spielt auch ohne Netz. Dateien mit ?v= aendern sich nie, alles andere kommt zuerst aus dem Netz */
const C = 'nachtschacht';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.open(C).then(async c => { for (const k of await c.keys()) if (/bilder-(figuren|klein|seite|wesen|gesichter)\.js/.test(k.url)) await c.delete(k); }).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method != 'GET' || u.origin != location.origin) return;
  const fest = u.searchParams.has('v') && /\.(js|css)$/.test(u.pathname), net = async c => { const r = await fetch(e.request); if (r.ok) { if (fest) for (const k of await c.keys()) if (new URL(k.url).pathname == u.pathname && k.url != u.href) c.delete(k); c.put(e.request, r.clone()); } return r; };
  e.respondWith(caches.open(C).then(async c => { const h = await c.match(e.request); if (fest && h) return h; try { return await net(c); } catch (x) { return h || Response.error(); } }));
});
