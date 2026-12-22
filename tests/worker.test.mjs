// Run: node --test tests/worker.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../worker.js', import.meta.url));
const { default: worker } = await import('data:text/javascript;base64,' + src.toString('base64'));
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const call = (path, env = {}, method = 'GET') =>
  worker.fetch(new Request('https://site.test' + path, { method }), { ASSETS: { fetch: async () => new Response('asset') }, ...env }, { waitUntil() {} });
const reply = (body, ok = true) => async () => new Response(JSON.stringify(body), { status: ok ? 200 : 500 });

test('static files pass through', async () => assert.equal(await (await call('/index.html')).text(), 'asset'));
test('robots and sitemap use the request origin', async () => {
  assert.match(await (await call('/robots.txt')).text(), /https:\/\/site\.test\/sitemap\.xml/);
  assert.match(await (await call('/sitemap.xml')).text(), /<loc>https:\/\/site\.test\/<\/loc>/);
});
test('API rejects POST', async () => assert.equal((await call('/api/yt', {}, 'POST')).status, 405));
test('YouTube stats are returned', async () => {
  globalThis.fetch = reply({ items: [{ statistics: { viewCount: '10', subscriberCount: '2', videoCount: '1' } }] });
  assert.equal((await (await call('/api/yt')).json()).views, 10);
});
test('YouTube failure gives 502', async () => {
  globalThis.fetch = async () => { throw new Error('down'); };
  assert.equal((await call('/api/yt')).status, 502);
});
test('APOD success and failure', async () => {
  globalThis.fetch = reply({ title: 'T' });
  assert.equal((await (await call('/api/apod')).json()).title, 'T');
  globalThis.fetch = reply({}, false);
  assert.equal((await call('/api/apod')).status, 502);
});
