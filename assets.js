// Downloads the solar system's files ahead of time and keeps them in the browser's Cache Storage,
// so later visits open straight from disk. Cached copies are re-checked quietly in the background.
const NAMES = [
  ...['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'moon', 'disk', 'disk2',
    'nebula', 'galaxy', 'comet', 'rock1', 'rock2', 'rock3', 'rock4'].map(n => `assets/space/${n}.jpg`),
  'assets/space/ring.png',
  ...['comet.jpg', 'inside.jpg', 'fireball.jpg', 'stars.jpg', 'clouds.webp', 'trail.jpg', 'spark.webp'].map(n => `assets/skins/${n}`),
  'assets/sfx/approach.mp3', 'assets/sfx/blast.mp3'];

const local = {};
export const url = path => local[path] || path;
let done = 0, job = null;
const listeners = new Set();

async function one(cache, path) {
  try {
    let res = await cache?.match(path);
    if (res) fetch(path, { cache: 'no-cache' }).then(x => x.ok && cache.put(path, x)).catch(() => {});
    else {
      res = await fetch(path);
      if (!res.ok) return;
      cache?.put(path, res.clone()).catch(() => {});
    }
    local[path] = URL.createObjectURL(await res.blob());
  } catch { /* the loader will try the normal address */ }
}

export function preload(onProgress) {
  if (onProgress) { listeners.add(onProgress); onProgress(done / NAMES.length); }
  return job ||= (async () => {
    let cache = null;
    try { cache = await caches.open('solar-assets-v1'); } catch { /* private mode or plain http */ }
    const queue = [...NAMES];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) { await one(cache, queue.shift()); done++; listeners.forEach(f => f(done / NAMES.length)); }
    }));
  })();
}
