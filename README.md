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


## Interactive astronomy experiences (COSMIC / 27)

The portfolio includes two additional browser-native experiments in the `Explore the neighbourhood` section:

- **Solar system:** selectable planets, orbit speed control, and pause/resume. The orbital layout is illustrative and intentionally not to scale.
- **Interactive Earth:** a locally rendered canvas globe with drag rotation, zoom, longitude/latitude readouts, and pause/resume. It uses no third-party 3D library or external map service.

Both experiences are implemented in the existing `index.html` and work without API keys. The original media assets, music player, book covers, gallery, ISS tracker, NASA APOD integration, YouTube counter, worker, and deployment configuration are retained.
