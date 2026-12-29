// Downloads with real byte progress, stall detection, retries and a persistent cache.
const BASE = 'assets/planets/', CACHE = 'solar-planets-v1';
const STALL = 20000;

async function cached() { try { return await caches.open(CACHE); } catch { return null; } }

async function fetchOnce(url, onBytes, signal) {
  const ctl = new AbortController(), abort = () => ctl.abort(signal.reason);
  signal?.addEventListener('abort', abort, { once: true });
  let timer;
  const feed = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(new Error('no data for 20 seconds')), STALL); };
  try {
    feed();
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error('server answered ' + res.status);
    const reader = res.body.getReader(), parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      feed(); parts.push(value); got += value.length; onBytes(got);
    }
    return new Blob(parts, { type: res.headers.get('content-type') || 'image/webp' });
  } catch (e) {
    throw ctl.signal.aborted && ctl.signal.reason instanceof Error ? ctl.signal.reason : e;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

export const canStore = async () => !!(await cached());

// download into the persistent cache without decoding; returns true if it was already saved
export async function prefetch(file, { onBytes = () => {}, signal, size } = {}) {
  const url = file.startsWith('assets/') ? file : BASE + file, cache = await cached();
  const hit = await cache?.match(url);
  if (hit && (!size || (await hit.blob()).size === size)) { onBytes(size || 0); return true; }
  for (let attempt = 1; ; attempt++) {
    try {
      const blob = await fetchOnce(url, onBytes, signal);
      await cache?.put(url, new Response(blob)).catch(e => console.warn('Could not save', file, e));
      return false;
    } catch (e) {
      if (signal?.aborted || attempt >= 3) throw e;
      onBytes(0);
      await new Promise(r => setTimeout(r, 600 * attempt));
    }
  }
}

// returns a decoded ImageBitmap, already flipped for WebGL
export async function loadImage(file, { onBytes = () => {}, signal, size, maxWidth } = {}) {
  const url = BASE + file, cache = await cached();
  for (let attempt = 1; ; attempt++) {
    try {
      let blob = null;
      const hit = await cache?.match(url);
      if (hit) { blob = await hit.blob(); if (size && blob.size !== size) blob = null; else onBytes(blob.size); }
      const fresh = !blob;
      if (fresh) blob = await fetchOnce(url, onBytes, signal);
      const opts = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
      if (maxWidth) Object.assign(opts, { resizeWidth: maxWidth, resizeHeight: maxWidth / 2, resizeQuality: 'high' });
      let bitmap;
      try { bitmap = await createImageBitmap(blob, opts); }
      catch (e) { await cache?.delete(url); throw new Error('the image could not be decoded'); }
      if (fresh) cache?.put(url, new Response(blob)).catch(() => {});
      return bitmap;
    } catch (e) {
      if (signal?.aborted || attempt >= 3) throw e;
      onBytes(0);
      await new Promise(r => setTimeout(r, 600 * attempt));
    }
  }
}
