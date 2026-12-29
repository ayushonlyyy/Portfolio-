// Keeps the solar system's pictures and sounds on the visitor's device, so the next visit opens fast.
const CACHE = 'solar-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('solar-') && k !== CACHE && k !== 'solar-planets-v1').map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || e.request.headers.has('range') || u.origin !== location.origin ||
      !/\/assets\/(space|skins|sfx|interior|sun|audio)\//.test(u.pathname)) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(e.request);
    const fresh = fetch(e.request).then(res => { if (res.status === 200) cache.put(e.request, res.clone()); return res; });
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {})); // show the saved copy now, update it quietly
    return saved;
  }));
});
