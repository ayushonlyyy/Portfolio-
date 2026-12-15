# Portfolio-
## Live YouTube views

The counter calls `/api/yt`, served by `worker.js`. **No API key is required.** The Worker tries, in order:
official YouTube API (only if you set a `YT_API_KEY` secret) -> free community API -> the public channel About page.
The answer is cached for 6 hours. Channel handle is `ayushonlyy` (change with a `YT_HANDLE` variable).
You just need to deploy this folder as a Cloudflare Worker (it includes `worker.js` and `wrangler.jsonc`).
