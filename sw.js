// The Solar System moved to its own site. This removes what the old explorer saved on visitors'
// devices (keeping only the impact simulation film) and then retires this worker.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  await caches.delete('solar-v3'); await caches.delete('solar-shell-v1');
  const planets = await caches.open('solar-planets-v1');
  for (const req of await planets.keys()) if (!req.url.endsWith('/assets/film/impact.mp4')) await planets.delete(req);
  await self.registration.unregister();
})()));
