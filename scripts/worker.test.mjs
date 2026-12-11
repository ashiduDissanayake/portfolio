import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

const get = (path, init) => worker.fetch(new Request('http://localhost' + path, init));

test('server serves the homepage shell and bundled frontend assets', async () => {
  const page = await get('/');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<noscript>.*HydraPath/);
  assert.match(html, /Why I start at the lake/);
  assert.match(html, /The small birds in Vision Quest stayed with me/);
  assert.match(html, /<h2>Recognition<\/h2>/);
  assert.match(html, /Devthon 2\.0/);
  const js = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(js);
  const bundle = await get(js);
  assert.equal(bundle.status, 200);
  assert.match(bundle.headers.get('content-type'), /javascript/);
  assert.equal((await get('/media/companion-still.webp')).headers.get('content-type'), 'image/webp');
  for (const file of ['/media/ashidu-companion.glb', '/media/companion-low.glb']) {
    const model = await get(file);
    assert.equal(model.headers.get('content-type'), 'model/gltf-binary');
    assert.equal(new Uint8Array(await model.arrayBuffer()).slice(0, 4).toString(), '103,108,84,70');
  }
  for (const material of ['gravel', 'mud', 'verge']) {
    for (const layer of ['color', 'surface']) {
      const texture = await get(`/media/shore/${material}-${layer}.webp`);
      assert.equal(texture.status, 200);
      assert.equal(texture.headers.get('content-type'), 'image/webp');
    }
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

test('the weather route uses coarse coordinates and returns only current conditions', async t => {
  const payload = (latitude,longitude) => ({
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({latitude,longitude}),
  });
  assert.equal((await get('/api/weather',payload(116,78))).status,400);
  assert.equal((await get('/api/weather',payload('6.9271',79.8612))).status,400);
  t.mock.method(globalThis,'fetch',async url => {
    const upstream=new URL(url);
    assert.equal(upstream.origin,'https://api.open-meteo.com');
    assert.equal(upstream.searchParams.get('latitude'),'6.9');
    assert.equal(upstream.searchParams.get('longitude'),'79.9');
    assert.equal(upstream.searchParams.get('timezone'),'auto');
    return Response.json({timezone:'Asia/Colombo',latitude:6.92,longitude:79.87,current:{
      time:1796791500,temperature_2m:25.4,relative_humidity_2m:91,cloud_cover:98,rain:.6,showers:.2,
      snowfall:0,wind_speed_10m:16.8,wind_gusts_10m:29.3,wind_direction_10m:265,weather_code:61,
    }});
  });
  const result=await get('/api/weather',payload(6.9271,79.8612));
  assert.equal(result.status,200);
  assert.equal(result.headers.get('Cache-Control'),'no-store');
  const weather=await result.json();
  assert.equal(weather.rain,.8);
  assert.equal(weather.humidity,91);
  assert.equal(weather.temperature,25.4);
  assert.equal(weather.timezone,'Asia/Colombo');
  assert.ok(!Object.hasOwn(weather,'latitude'));
  assert.ok(!Object.hasOwn(weather,'longitude'));
  globalThis.fetch.mock.mockImplementation(async (url,init)=>{
    const upstream=new URL(url);
    if(upstream.hostname==='api.open-meteo.com') return new Response('',{status:503});
    assert.equal(upstream.origin,'https://api.met.no');
    assert.equal(upstream.searchParams.get('lat'),'6.9');
    assert.equal(upstream.searchParams.get('lon'),'79.9');
    assert.match(init.headers['User-Agent'],/AshiduDissanayakePortfolio/);
    return Response.json({properties:{timeseries:[{
      time:'2026-12-09T06:00:00Z',
      data:{instant:{details:{
        air_temperature:24.1,relative_humidity:83,cloud_area_fraction:72,wind_speed:5,wind_from_direction:250,
      }},next_1_hours:{summary:{symbol_code:'lightrain_day'},details:{precipitation_amount:.4}}},
    }]}});
  });
  const fallback=await (await get('/api/weather',payload(6.9271,79.8612))).json();
  assert.equal(fallback.provider,'met-norway');
  assert.equal(fallback.rain,.4);
  assert.equal(fallback.wind,18);
  globalThis.fetch.mock.mockImplementation(async ()=>new Response('',{status:503}));
  assert.equal((await get('/api/weather',payload(6.9271,79.8612))).status,503);
});
