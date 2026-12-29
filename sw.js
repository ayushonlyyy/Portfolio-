// Keeps the solar system's pictures, sounds and code on the visitor's device, so the next visit opens fast
// and works without a connection.
const CACHE = 'solar-v3', SHELL = 'solar-shell-v1', PLANETS = 'solar-planets-v1';
const CORE = ['./', 'index.html', 'cosmic.css', 'solar.js', 'credits.js', 'game3d.js', 'earth.js', 'impact.js',
  ...['app', 'audio', 'aurora', 'compare', 'compat', 'content', 'data', 'ephem', 'extras', 'glb', 'layers', 'loader', 'missions', 'orbits', 'physics', 'quality', 'shaders', 'sun', 'voyager', 'world'].map(n => 'solar/' + n + '.js'),
  ...['three.module.min', 'GLTFLoader', 'DRACOLoader', 'BufferGeometryUtils', 'meshopt_decoder_module'].map(n => 'solar/vendor/' + n + '.js'),
  'solar/solar.css', 'solar/manifest.json'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(SHELL).then(c => Promise.allSettled(CORE.map(u => c.add(new Request(u, { cache: 'no-cache' }))))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('solar-') && ![CACHE, SHELL, PLANETS].includes(k)).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || e.request.headers.has('range') || u.origin !== location.origin) return;
  if (/\/assets\/(space|skins|sfx|interior|sun|audio)\//.test(u.pathname)) {
    e.respondWith(caches.open(CACHE).then(async cache => {
      const saved = await cache.match(e.request);
      const fresh = fetch(e.request).then(res => { if (res.status === 200) cache.put(e.request, res.clone()); return res; });
      if (!saved) return fresh;
      e.waitUntil(fresh.catch(() => {})); // show the saved copy now, update it quietly
      return saved;
    }));
  } else if (/\/assets\/(models|missions|planets|film)\//.test(u.pathname)) {
    // already saved by the loading screen: read that copy instead of keeping a second one
    e.respondWith(caches.open(PLANETS).then(async cache => (await cache.match(e.request)) || fetch(e.request)));
  } else if (e.request.mode === 'navigate' || /\.(js|css|json|html|webp|png|jpg|svg)$/.test(u.pathname)) {
    // pages and code: newest copy when online, saved copy when not
    e.respondWith(fetch(e.request).then(res => {
      if (res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(SHELL).then(c => c.put(e.request, copy))); }
      return res;
    }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
  }
});
