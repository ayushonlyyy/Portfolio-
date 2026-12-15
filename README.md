# Portfolio-
## Live YouTube views

The counter calls `/api/yt`, served by `worker.js`. **No API key is required.** The Worker tries, in order:
official YouTube API (only if you set a `YT_API_KEY` secret) -> free community API -> the public channel About page.
The answer is cached for 6 hours. Channel handle is `ayushonlyy` (change with a `YT_HANDLE` variable).
You just need to deploy this folder as a Cloudflare Worker (it includes `worker.js` and `wrangler.jsonc`).

## Space sections (ISS tracker, NASA Picture of the Day)

No setup needed. The ISS position comes from the free wheretheiss.at API (called by the browser, refreshed every 5 s while visible).
The Picture of the Day is served by `worker.js` at `/api/apod` (cached 6 h); if the Worker is not deployed, the browser asks NASA directly.
Optional: add a free `NASA_API_KEY` (api.nasa.gov) as a Worker variable for higher limits.
