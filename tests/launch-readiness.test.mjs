// Launch checks: Pro purchases in the phone apps are recognized, the sign-in sheet links the legal pages, /api/health
// answers, and no job is scheduled in both Vercel Cron and pg_cron.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import health from '../apps/web/pages/api/health.ts';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('a purchase counts as Pro only under the live RevenueCat entitlement', () => {
  const src = read('apps/web/public/app/js/native.js');
  const lines = src.split('\n').filter((l) => /^const (RC_ENTITLEMENT|rcHasPro)=/.test(l));
  assert.equal(lines.length, 2);
  const hasPro = vm.runInNewContext(lines.join('\n') + '\nrcHasPro');
  const info = (active) => ({ customerInfo: { entitlements: { active } } });
  assert.equal(hasPro(info({ capitol_receipts_pro: { isActive: true } })), true);
  assert.equal(hasPro(info({ pro: { isActive: true } })), false);
  for (const r of [undefined, {}, { customerInfo: {} }, info({})]) assert.equal(hasPro(r), false);
  assert.equal((src.match(/rcHasPro\(r\)/g) || []).length, 2, 'buying and restoring both use the check');
  assert.doesNotMatch(src, /active\.pro\b/);
});

test('the sign-in sheet links the terms and the privacy policy', () => {
  for (const f of ['apps/web/public/app/js/account.js', 'apps/web/components/next-app/AuthSheet.tsx']) {
    const src = read(f);
    for (const p of ['terms', 'privacy']) assert.ok(src.includes(`href="https://www.capitolreceipts.com/${p}"`), `${f}: ${p}`);
  }
});

const call = (method) => {
  const out = { headers: {} };
  health({ method }, { setHeader(k, v) { out.headers[k.toLowerCase()] = v; }, status(c) { out.code = c; return this; }, json(b) { out.body = b; } });
  return out;
};
test('/api/health answers 200 with ok: true and is never cached', () => {
  const r = call('GET');
  assert.equal(r.code, 200);
  assert.equal(r.body.ok, true);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal(call('HEAD').code, 200);
  assert.equal(call('POST').code, 405);
});

test('jobs that pg_cron runs are not scheduled in Vercel too, and every Vercel cron has a handler', async () => {
  const { jobs } = (await import('../apps/web/server/cron-jobs.js')).default;
  const names = JSON.parse(read('apps/web/vercel.json')).crons.map((c) => c.path.replace('/api/cron/', ''));
  for (const n of ['daily-metrics']) assert.ok(!names.includes(n), n);
  assert.deepEqual(names, ['uptime', 'uptime-backup', 'function-alerts', 'weekly-briefing', 'sitemap-warm']);
  for (const n of names) assert.equal(typeof jobs[n], 'function', n);
});
