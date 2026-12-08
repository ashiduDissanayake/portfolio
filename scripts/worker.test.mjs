import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

const get = (path, init) => worker.fetch(new Request('http://localhost' + path, init));

test('server serves the homepage shell and bundled frontend assets', async () => {
  const page = await get('/');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<noscript>.*HydraPath/);
  assert.match(html, /<h2>Recognition<\/h2>/);
  assert.match(html, /Devthon 2\.0/);
  const js = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(js);
  const bundle = await get(js);
  assert.equal(bundle.status, 200);
  assert.match(bundle.headers.get('content-type'), /javascript/);
  for (const file of ['/media/dawn-reservoir.webp', '/media/dawn-reservoir-mobile.webp']) {
    assert.equal((await get(file)).headers.get('content-type'), 'image/webp');
  }
  assert.equal((await get('/media/companion-still.webp')).headers.get('content-type'), 'image/webp');
  for (const file of ['/media/ashidu-companion.glb', '/media/companion-low.glb']) {
    const model = await get(file);
    assert.equal(model.headers.get('content-type'), 'model/gltf-binary');
    assert.equal(new Uint8Array(await model.arrayBuffer()).slice(0, 4).toString(), '103,108,84,70');
  }
  assert.equal((await get('/media/duothan-champions.webp')).status, 200);
  assert.equal((await get('/media/hydrapath-poster.webp')).status, 200);
  assert.equal((await get('/unknown-file')).status, 404);
});

test('the catalogue filters, validates requests and supports revalidation', async () => {
  const res = await get('/api/projects?track=Embedded&q=esp32');
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).items.map(p => p.slug), ['shadow']);
  assert.ok(res.headers.get('etag'));
  const cached = await get('/api/projects?track=Embedded&q=esp32', { headers: { 'If-None-Match': res.headers.get('etag') } });
  assert.equal(cached.status, 304);
  assert.equal((await get('/api/projects?track=other')).status, 400);
  assert.equal((await get('/api/projects/' + 'not-a-project')).status, 404);
});

test('every case study is addressable and includes only publishable evidence', async () => {
  const { items } = await (await get('/api/projects')).json();
  assert.equal(items.length, 6);
  for (const p of items) {
    const response = await get('/work/' + p.slug);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes(`<title>${p.title} — Ashidu Dissanayake</title>`));
    const body = await (await get('/api/projects/' + p.slug)).json();
    assert.ok(body.item.contribution.length);
    if (p.slug === 'telq') assert.deepEqual(body.item.evidence, []);
  }
  assert.equal((await get('/work/anything')).status, 404);
});
