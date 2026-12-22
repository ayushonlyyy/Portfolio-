// Cloudflare Worker: serves the static site + a tiny /api/yt endpoint.
// /api/yt returns your channel's live stats from the official YouTube Data API v3.
// The result is cached at Cloudflare for 6 hours, so the API is hit at most ~4 times a day.
//
// Setup (once):
//   Works with NO key. (Optional: add secret YT_API_KEY for the official API, and variable YT_HANDLE.)
const SIX_HOURS = 6 * 60 * 60;
const timeout = () => AbortSignal.timeout(8000);

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') && request.method !== 'GET' && request.method !== 'HEAD')
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    // Built from the request's own origin, so no domain is hard-coded.
    if (url.pathname === '/robots.txt') return text('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ' + url.origin + '/sitemap.xml\n', 'text/plain');
    if (url.pathname === '/sitemap.xml') return text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + url.origin + '/</loc></url></urlset>', 'application/xml');
    if (url.pathname === '/api/yt') return ytStats(request, env, ctx);
    if (url.pathname === '/api/apod') return apod(request, env, ctx);
    return env.ASSETS.fetch(request);
  },
};

async function ytStats(request, env, ctx) {
  const cache = caches.default;
  const key = new Request(new URL('/api/yt', request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  const handle = (env.YT_HANDLE || 'ayushonlyy').replace(/^@/, '');
  let st = null;
  // Tries these in order, first one that works wins. No API key is needed for #2 and #3.
  for (const src of [officialApi, operationalApi, aboutPage]) {
    try { st = await src(handle, env); } catch (e) { st = null; }
    if (st && st.views > 0) break;
  }
  if (!st || !(st.views > 0)) return json({ error: 'could not read channel stats' }, 502, 60);

  const res = json({ ...st, at: Date.now() }, 200, SIX_HOURS);
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

function fromItems(d) {
  const s = d && d.items && d.items[0] && d.items[0].statistics;
  if (!s) return null;
  return { views: +s.viewCount, subs: +s.subscriberCount || 0, hidden: !!s.hiddenSubscriberCount, videos: +s.videoCount || 0 };
}

// 1) Official YouTube Data API v3 (only if YT_API_KEY is set)
async function officialApi(handle, env) {
  if (!env.YT_API_KEY) return null;
  const r = await fetch('https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=@' +
    encodeURIComponent(handle) + '&key=' + encodeURIComponent(env.YT_API_KEY), { signal: timeout() });
  return r.ok ? fromItems(await r.json()) : null;
}

// 2) Free community API, same JSON shape as the official one, no key
async function operationalApi(handle) {
  const r = await fetch('https://yt.lemnoslife.com/channels?part=statistics&forHandle=@' + encodeURIComponent(handle), { signal: timeout() });
  return r.ok ? fromItems(await r.json()) : null;
}

// 3) Read the public channel "About" page (shows total views, subscribers, videos)
async function aboutPage(handle) {
  const r = await fetch('https://www.youtube.com/@' + encodeURIComponent(handle) + '/about', {
    signal: timeout(),
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
      'accept-language': 'en-US,en;q=0.9', cookie: 'CONSENT=YES+1; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg' },
  });
  if (!r.ok) return null;
  const html = await r.text();
  const num = (re) => { const m = html.match(re); return m ? +m[1].replace(/[^0-9]/g, '') : 0; };
  const views = num(/"viewCountText":"([\d,\.]+) views?"/);
  const videos = num(/"videoCountText":"([\d,\.]+) videos?"/);
  const sm = html.match(/"subscriberCountText":"([\d\.,]+)([KMB]?) subscribers?"/);
  let subs = 0;
  if (sm) subs = Math.round(parseFloat(sm[1].replace(/,/g, '')) * ({ K: 1e3, M: 1e6, B: 1e9 }[sm[2]] || 1));
  return views ? { views, subs, hidden: !sm, videos } : null;
}

// NASA Astronomy Picture of the Day, cached 6 hours. Uses NASA_API_KEY if set, else the public DEMO_KEY.
async function apod(request, env, ctx) {
  const cache = caches.default;
  const key = new Request(new URL('/api/apod', request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  try {
    const r = await fetch('https://api.nasa.gov/planetary/apod?thumbs=true&api_key=' + encodeURIComponent(env.NASA_API_KEY || 'DEMO_KEY'), { signal: timeout() });
    if (!r.ok) return json({ error: 'NASA ' + r.status }, 502, 60);
    const d = await r.json();
    const res = json({ title: d.title, date: d.date, explanation: d.explanation, url: d.url, hdurl: d.hdurl,
      media_type: d.media_type, thumbnail_url: d.thumbnail_url, copyright: d.copyright }, 200, SIX_HOURS);
    ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return json({ error: 'fetch failed' }, 502, 60);
  }
}

function text(body, type) {
  return new Response(body, { headers: { 'content-type': type + '; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
}

function json(obj, status, maxAge) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'public, max-age=' + maxAge,
    },
  });
}
