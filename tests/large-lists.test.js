// The biggest public lists are read in small pieces so a busy database stays inside its 3-second limit.
// These tests run the real code against a small fake database and check that visitors get the same answers.
const test = require('node:test');
const assert = require('node:assert/strict');
const https = require('node:https');
const zlib = require('node:zlib');
const { EventEmitter } = require('node:events');

/* ---------- /api/db: the bills list ---------- */
const FULL = '{"1-s-1": ["a", null], "1-s-2": ["b", {"D": 2}], "1-hr-10": ["c"]}';
let parts, stamp, broken, asked;
const reset = () => { parts = { 'bills:001': '{"1-s-1": ["a", null], "1-s-2": ["b", {"D": 2}]}', 'bills:002': '{"1-hr-10": ["c"]}' }; stamp = 'T1'; broken = null; asked = []; };
https.request = () => Object.assign(new EventEmitter(), { end() {} }); // outage notice
https.get = (o, cb) => {
  const p = decodeURIComponent(o.path.replace('/rest/v1/', '')); asked.push(p);
  let status = 200, body;
  if (p.startsWith('light_cache?')) body = JSON.stringify(Object.keys(parts).map((kind) => ({ kind, updated_at: stamp })));
  else { const k = p.split('kind=')[1]; if (k === broken) { status = 500; body = '{"code":"57014"}'; } else body = k === 'bills' ? FULL : parts[k]; }
  const res = Object.assign(new EventEmitter(), { statusCode: status, headers: { 'content-encoding': 'gzip', 'content-range': '0-0/*' } });
  setImmediate(() => { cb(res); res.emit('data', zlib.gzipSync(body)); res.emit('end'); });
  return Object.assign(new EventEmitter(), { destroy() {} });
};
const fresh = () => { const f = require.resolve('../apps/web/server/db.js'); delete require.cache[f]; return require(f); };
const get = (handler) => new Promise((resolve) => {
  const res = { statusCode: 0, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(b) { resolve({ status: this.statusCode, headers: this.headers, body: String(b) }); } };
  handler({ method: 'GET', url: '/api/db?q=' + encodeURIComponent('rpc/get_light?kind=bills'), headers: {} }, res);
});
const whole = () => asked.filter((p) => p.endsWith('kind=bills')).length;

test('bills list: parts are joined into exactly the stored copy, without reading it whole', async () => {
  reset();
  const r = await get(fresh());
  assert.equal(r.status, 200); assert.equal(r.body, FULL); assert.equal(whole(), 0);
});

test('bills list: parts not built yet, so the stored copy is used', async () => {
  reset(); parts = {};
  const r = await get(fresh());
  assert.equal(r.body, FULL); assert.equal(whole(), 1);
});

test('bills list: unchanged data is not read again, and rebuilt data is', async (t) => {
  reset(); const h = fresh();
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  await get(h);
  asked = []; t.mock.timers.tick(61e3);
  assert.equal((await get(h)).body, FULL); assert.equal(asked.length, 1);
  asked = []; stamp = 'T2'; parts['bills:002'] = '{"1-hr-10": ["new"]}'; t.mock.timers.tick(61e3);
  assert.match((await get(h)).body, /"new"/); assert.ok(asked.length > 1);
});

test('bills list: when a part fails, the last good copy is served', async (t) => {
  reset(); const h = fresh();
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  await get(h);
  stamp = 'T2'; broken = 'bills:002'; t.mock.timers.tick(61e3);
  const r = await get(h);
  assert.equal(r.status, 200); assert.equal(r.body, FULL); assert.equal(whole(), 0);
});

/* ---------- sitemaps and list pages ---------- */
const pad = (n) => String(n).padStart(6, '0');
const VOTES = Array.from({ length: 12345 }, (_, i) => ({ key: 'k' + pad(i), title: 'Vote ' + i, updated_at: '2026-12-01', chamber: 'H', voted_on: '2020-01-01', congress: 119 - Math.floor(i / 2000) }));
const STEP = 500;
let map, urls;
globalThis.fetch = async (u, o) => {
  const url = new URL(u), s = url.searchParams; urls.push(url);
  let rows;
  if (url.pathname.endsWith('/light_cache')) rows = map ? [{ payload_json: map }] : [];
  else {
    rows = VOTES;
    for (const v of s.getAll('key')) { const [, op, k] = v.match(/^(\w+)\.(.*)$/); rows = rows.filter((r) => ({ gte: r.key >= k, gt: r.key > k, lt: r.key < k })[op]); }
    if (s.get('congress')) rows = rows.filter((r) => r.congress <= +s.get('congress').slice(4));
  }
  const total = rows.length, [a, b] = (o.headers.Range || '0-999').split('-').map(Number);
  rows = rows.slice(a, Math.min(b + 1, a + 1000));
  return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-range': `${a}-${b}/${total}` } });
};
const MAP = () => { const c = {}; VOTES.forEach((v) => c[v.congress] = (c[v.congress] || 0) + 1);
  return { vote_index: { step: STEP, total: VOTES.length, indexable: VOTES.length, starts: VOTES.filter((_, i) => i % STEP === 0).map((v) => v.key), congresses: Object.entries(c).map(([k, n]) => [+k, n]).sort((x, y) => y[0] - x[0]) } }; };
const load = (m) => { map = m; urls = []; const f = require.resolve('../apps/web/server/_seo_types.js'); delete require.cache[f]; return require(f); };

test('sitemaps: same files with and without the map, and no large offsets with it', async () => {
  const old = load(null), want = []; for (const n of ['votes-1', 'votes-2', 'votes-3']) want.push(await old.sitemapFile(n));
  const now = load(MAP()), got = []; for (const n of ['votes-1', 'votes-2', 'votes-3']) got.push(await now.sitemapFile(n));
  assert.deepEqual(got, want); assert.equal(got[2], null);
  assert.equal(got[1].split('<url>').length - 1, 2345);
  assert.ok(urls.every((u) => !u.searchParams.has('offset')));
});

test('sitemaps: records added after the map was built are still listed, even a large batch', async () => {
  const m = MAP(); m.vote_index.starts = m.vote_index.starts.filter((_, i) => i !== 21 && i !== 22); // one range now holds 1,500 rows
  const xml = await load(m).sitemapFile('votes-2');
  assert.equal(xml.split('<url>').length - 1, 2345);
});

test('list pages: same rows with and without the map', async () => {
  for (const p of [1, 8, 9, 17, 49, 50, 51]) {
    const want = await load(null).HUBS.votes(p), got = await load(MAP()).HUBS.votes(p);
    assert.deepEqual(got, want, 'page ' + p);
  }
});
