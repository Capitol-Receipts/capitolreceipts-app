const { watch } = require('./_watch');
/* Cached, read-only window onto the public tables. Browsers ask /api/db?q=<path>; Vercel's CDN keeps each answer for
   5 minutes (and serves the last good copy for up to a day while it refreshes or if the database is slow), so a traffic
   spike costs the database one request per URL per few minutes instead of one per visitor. Bytes are passed through
   still gzipped, so even the largest payload stays small. Only public tables and get_light are allowed. */
const https = require('https');
const zlib = require('zlib');

const HOST = 'hxgckcriehvrolwnabpd.supabase.co';
const KEY = 'sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J'; // public, read-only
const ALLOW = new Set(['members', 'nominations', 'roll_calls', 'photos', 'app_meta', 'people', 'careers', 'appointees', 'bills', 'pacs', 'lobby_clients', 'committees', 'zip_districts', 'corrections', 'races', 'outside_groups', 'congress_votes', 'companies', 'member_extras', 'caucuses', 'judges', 'vote_index', 'lobby_firms', 'ethics_matters', 'rpc/get_light', 'rpc/vote_slice']);
const OK_CC = 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400';

function upstream(path, range, count) {
  const headers = { apikey: KEY, Accept: 'application/json', 'Accept-Encoding': 'gzip' };
  if (range) { headers.Range = range; headers['Range-Unit'] = 'items'; }
  if (count) headers.Prefer = 'count=exact';
  return new Promise((resolve, reject) => {
    const r = https.get({ host: HOST, path: '/rest/v1/' + path, headers, timeout: 20000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    r.on('timeout', () => r.destroy(new Error('timeout')));
    r.on('error', reject);
  });
}

let lastNotify = 0;
function notifyDown() { // the monitor checks the database itself before emailing
  const sk = process.env.SUPABASE_SECRET_KEY;
  if (!sk || Date.now() - lastNotify < 300e3) return; lastNotify = Date.now();
  const r = https.request({ host: HOST, path: '/functions/v1/uptime?db=1', method: 'POST', timeout: 15000, headers: { apikey: sk, 'Content-Type': 'application/json', 'Content-Length': 2 } }, (res) => res.resume());
  r.on('error', () => {}); r.on('timeout', () => r.destroy()); r.end('{}');
}

// The past-members and appointees lists are 3 to 4 MB of JSON each. Like the bills list, they are stored in parts
// (people:001, ..., appointees:001, ...) and joined back into the same bytes, so no single read comes near the
// database's 3-second limit when it is busy.
const LIST_PARTS = { 'rpc/get_light?kind=people': 'people', 'rpc/get_light?kind=appointees': 'appointees' };
const listCopies = {}; // kind -> { stamp, r }
async function partsList(kind, whole) {
  for (let i = 0; i < 2; i++) {
    const meta = await ask(`light_cache?select=kind,updated_at&kind=like.${kind}:*&order=kind`);
    if (!meta || meta.status >= 400) return meta;
    const stamp = text(meta).toString('utf8'), kinds = JSON.parse(stamp).map((x) => x.kind);
    if (!kinds.length) return ask(whole); // parts not built yet: the single stored copy
    const copy = listCopies[kind];
    if (copy && copy.stamp === stamp) return copy.r;
    const got = [];
    for (let at = 0; at < kinds.length; at += AT_ONCE) {
      const batch = await Promise.all(kinds.slice(at, at + AT_ONCE).map((k) => ask('rpc/get_light?kind=' + k)));
      const bad = batch.findIndex((r) => !r || r.status >= 400);
      if (bad >= 0) return batch[bad];
      got.push(...batch);
    }
    const again = await ask(`light_cache?select=kind,updated_at&kind=like.${kind}:*&order=kind`);
    if (!again || again.status >= 400) return again;
    if (text(again).toString('utf8') !== stamp) continue;
    const out = [Buffer.from('[')];
    got.forEach((r, n) => { const b = text(r); if (n) out.push(Buffer.from(', ')); out.push(b.subarray(1, b.length - 1)); });
    out.push(Buffer.from(']'));
    const headers = { ...got[0].headers }; delete headers['content-encoding'];
    listCopies[kind] = { stamp, r: { status: 200, headers, body: Buffer.concat(out) } };
    return listCopies[kind].r;
  }
  return ask(whole);
}

async function withRetry(q, range, count) {
  if (q === BILLS && !range && !count) return billsList();
  if (LIST_PARTS[q] && !range && !count) return partsList(LIST_PARTS[q], q);
  return ask(q, range, count);
}

async function ask(q, range, count) {
  let r = null;
  for (let i = 0; i < 2; i++) { // one retry only, so a struggling database isn't hit with a retry storm
    try { r = await upstream(q.startsWith('rpc/get_light?') ? q.replace('rpc/get_light?', 'rpc/get_light_json?') : q, range, count); } catch (e) { notifyDown(); return r; }
    if (r && r.status < 500) return r;
    await new Promise((f) => setTimeout(f, 1500));
  }
  if (r && r.status >= 500) notifyDown();
  return r;
}

// The full bills list is about 10 MB of JSON. Read in one go it can pass the database's 3-second limit when the database
// is busy, so it is read from light_cache in small parts (built by private.refresh_list_cache) and joined back into the
// same bytes. A two-column read of the parts' build time comes first: if it hasn't changed since the copy this
// instance holds, nothing else is read.
const BILLS = 'rpc/get_light?kind=bills', AT_ONCE = 3;
const PARTS = 'light_cache?select=kind,updated_at&kind=like.bills:*&order=kind';
const text = (r) => (r.headers['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.body) : r.body);
let billsCopy = null; // { stamp, r }
async function billsList() {
  for (let i = 0; i < 2; i++) {
    const m = await ask(PARTS);
    if (!m || m.status >= 400) return m;
    const stamp = text(m).toString('utf8'), kinds = JSON.parse(stamp).map((x) => x.kind);
    if (!kinds.length) return ask(BILLS); // parts not built yet: the single stored copy
    if (billsCopy && billsCopy.stamp === stamp) return billsCopy.r;
    const got = [];
    for (let at = 0; at < kinds.length; at += AT_ONCE) {
      const batch = await Promise.all(kinds.slice(at, at + AT_ONCE).map((k) => ask('rpc/get_light?kind=' + k)));
      const bad = batch.findIndex((r) => !r || r.status >= 400);
      if (bad >= 0) return batch[bad]; // the caller serves the last good copy instead
      got.push(...batch);
    }
    // rebuilt while we were reading? then the parts could be from two builds: read again
    const again = await ask(PARTS);
    if (!again || again.status >= 400) return again;
    if (text(again).toString('utf8') !== stamp) continue;
    const out = [Buffer.from('{')];
    got.forEach((r, n) => { const b = text(r); if (n) out.push(Buffer.from(', ')); out.push(b.subarray(1, b.length - 1)); });
    out.push(Buffer.from('}'));
    const headers = { ...got[0].headers }; delete headers['content-encoding'];
    billsCopy = { stamp, r: { status: 200, headers, body: Buffer.concat(out) } };
    return billsCopy.r;
  }
  return ask(BILLS);
}

// Per-instance memory: requests for the same URL arriving together share one database call, a fresh copy is reused
// for a minute, and if the database fails the last good copy (up to a day old) is served instead of an error.
const MEM = new Map(), INFLIGHT = new Map(), FRESH = 60e3, KEEP = 864e5, MAX_BYTES = 300e6;
let memBytes = 0;
function remember(key, r) {
  const old = MEM.get(key); if (old) memBytes -= old.r.body.length;
  MEM.delete(key); MEM.set(key, { at: Date.now(), r }); memBytes += r.body.length;
  for (const [k, v] of MEM) { if (memBytes <= MAX_BYTES) break; MEM.delete(k); memBytes -= v.r.body.length; }
}
async function shared(key, load) {
  const hit = MEM.get(key);
  if (hit && Date.now() - hit.at < FRESH) return hit.r;
  if (!INFLIGHT.has(key)) INFLIGHT.set(key, load().finally(() => INFLIGHT.delete(key)));
  const r = await INFLIGHT.get(key);
  if (r && r.status < 400) { remember(key, r); return r; }
  if (hit && Date.now() - hit.at < KEEP && (!r || r.status >= 500)) return hit.r;
  return r;
}

// The database sends lightly gzipped bytes. Re-pack each answer once per copy kept: brotli for browsers that take it
// (about half the size), maximum gzip otherwise. The CDN keeps each version, so this runs a few times per URL per day.
const Q = zlib.constants.BROTLI_PARAM_QUALITY, HINT = zlib.constants.BROTLI_PARAM_SIZE_HINT;
function encoded(r, ae) {
  try {
    if (!r._raw) r._raw = r.headers['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.body) : r.body;
    if (/\bbr\b/.test(ae)) {
      if (!r._br) r._br = zlib.brotliCompressSync(r._raw, { params: { [Q]: r._raw.length > 2.5e6 ? 6 : 9, [HINT]: r._raw.length } });
      return { enc: 'br', body: r._br };
    }
    if (/\bgzip\b/.test(ae)) {
      if (!r._gz) r._gz = zlib.gzipSync(r._raw, { level: 9 });
      return { enc: 'gzip', body: r._gz };
    }
    return { enc: null, body: r._raw };
  } catch (e) {
    return { enc: r.headers['content-encoding'] || null, body: r.body };
  }
}

const handler = async (req, res) => {
  const send = (status, body, cc) => { res.statusCode = status; res.setHeader('Cache-Control', cc); res.setHeader('Content-Type', 'application/json'); res.end(body); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, '{"error":"GET only"}', 'no-store');
  const sp = new URL(req.url, 'http://x').searchParams;
  const q = sp.get('q') || '', range = sp.get('range') || '', count = sp.get('count') === '1';
  if (range && !/^\d{1,7}-\d{1,7}$/.test(range)) return send(400, '{"error":"bad range"}', 'public, s-maxage=3600');
  const table = q.split('?')[0];
  if (!ALLOW.has(table) || q.length > 2000 || /[\r\n]/.test(q)) return send(400, '{"error":"not allowed"}', 'public, s-maxage=3600');

  const r = await shared(q + '|' + range + '|' + (count ? 1 : 0), () => withRetry(q, range, count));
  if (!r) return send(503, '{"error":"database unavailable"}', 'no-store');
  if (r.headers['content-range']) res.setHeader('Content-Range', r.headers['content-range']);
  if (r.status >= 400) {
    let eb = r.body; try { if (r.headers['content-encoding'] === 'gzip') eb = zlib.gunzipSync(eb); } catch (e) { /* keep raw */ }
    return send(r.status, eb.toString('utf8').slice(0, 500), r.status >= 500 ? 'no-store' : 'public, s-maxage=60');
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Vary', 'Accept-Encoding');
  const out = encoded(r, String(req.headers['accept-encoding'] || ''));
  if (out.enc) res.setHeader('Content-Encoding', out.enc);
  res.setHeader('Cache-Control', OK_CC);
  res.setHeader('CDN-Cache-Control', OK_CC);
  res.end(out.body);
};

module.exports = watch(handler);
