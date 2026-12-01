/* Scheduled jobs, run by Vercel Cron (see vercel.json). Every request must carry `Authorization: Bearer <CRON_SECRET>`.
   Each job returns { ok, ...details }; a failing job answers 500 so it shows as failed in Vercel and in the logs. */
const SB = 'https://hxgckcriehvrolwnabpd.supabase.co';
const KEY = () => process.env.SUPABASE_SECRET_KEY || '';
const PUB = 'sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J';
const get = (u, ms = 20000, init = {}) => fetch(u, { ...init, signal: AbortSignal.timeout(ms), redirect: 'follow' });

async function post(fn, body, ms = 280000) {
  const r = await get(`${SB}/functions/v1/${fn}`, ms, { method: 'POST', headers: { apikey: KEY(), 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const text = await r.text();
  if (!r.ok) throw new Error(`${fn} answered ${r.status}: ${text.slice(0, 200)}`);
  return { status: r.status, body: text.slice(0, 500) };
}

const jobs = {
  // replaces the pg_cron job "uptime-check" (every 5 minutes)
  uptime: async () => { const r = await get(`${SB}/functions/v1/uptime`, 60000, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); if (!r.ok) throw new Error('uptime function answered ' + r.status); return { status: r.status }; },
  // replaces the pg_cron job "capitolreceipts-daily-metrics"
  'daily-metrics': async () => { const r = await get(`${SB}/rest/v1/rpc/cron_daily_metrics`, 60000, { method: 'POST', headers: { apikey: KEY(), Authorization: 'Bearer ' + KEY(), 'Content-Type': 'application/json' }, body: '{}' }); if (!r.ok) throw new Error('cron_daily_metrics answered ' + r.status + ' ' + (await r.text()).slice(0, 200)); return { status: r.status }; },
  // replaces the weekly-briefing workflow (Fridays 4:30 p.m. Eastern)
  'weekly-briefing': () => post('send-alerts', { mode: 'briefing', dry: false }),
  // replaces the same-day trade alert emails; the daily data update also calls send-alerts
  'send-alerts': () => post('send-alerts', {}),
  // replaces the "Uptime check" workflow: independent of Supabase's own monitor
  'uptime-backup': async () => {
    const checks = [['App', 'https://app.capitolreceipts.com/', 'Capitol'], ['Website', 'https://www.capitolreceipts.com/', 'Capitol Receipts'], ['Record page', 'https://www.capitolreceipts.com/member/P000197/nancy-pelosi', 'Pelosi'], ['Data proxy', 'https://app.capitolreceipts.com/api/db?q=app_meta%3Fselect%3Dkey%26key%3Deq.asOf', 'asOf']];
    const down = [];
    for (const [name, url, must] of checks) {
      let ok = false;
      for (let i = 0; i < 3 && !ok; i++) { try { const r = await get(url, 20000); ok = r.status === 200 && (await r.text()).includes(must); } catch {} if (!ok) await new Promise((f) => setTimeout(f, 8000)); }
      if (!ok) down.push(name);
    }
    let last = null;
    try { const r = await get(`${SB}/rest/v1/service_status?select=checked_at&order=checked_at.desc&limit=1`, 20000, { headers: { apikey: PUB } }); last = (await r.json())[0]?.checked_at; } catch {}
    if (!last || Date.now() - new Date(last).getTime() > 20 * 60e3) down.push('Supabase monitor (last run ' + (last || 'never') + ')');
    if (down.length) throw new Error('down: ' + down.join(', '));
    return { checked: checks.length, monitor: last };
  },
  // replaces the "Function alerts" workflow: any edge function with 3+ server errors in the last hour
  'function-alerts': async () => {
    const token = process.env.SUPABASE_ACCESS_TOKEN; if (!token) return { skipped: 'SUPABASE_ACCESS_TOKEN not set' };
    const ref = 'hxgckcriehvrolwnabpd', end = new Date(), start = new Date(+end - 3600e3);
    const sql = 'select m.function_id as fn, count(*) as n from function_edge_logs cross join unnest(metadata) as m cross join unnest(m.response) as r where r.status_code >= 500 group by fn order by n desc';
    const r = await get(`https://api.supabase.com/v1/projects/${ref}/analytics/endpoints/logs.all?` + new URLSearchParams({ sql, iso_timestamp_start: start.toISOString(), iso_timestamp_end: end.toISOString() }), 30000, { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) throw new Error('logs API answered ' + r.status);
    const bad = ((await r.json()).result || []).filter((x) => Number(x.n) >= 3);
    if (bad.length) throw new Error(bad.length + ' edge function(s) failing: ' + bad.map((x) => x.fn).join(', '));
    return { failing: 0 };
  },
  // replaces the "Warm sitemaps" workflow
  'sitemap-warm': async () => {
    const idx = await (await get('https://www.capitolreceipts.com/sitemap.xml', 60000, { headers: { 'User-Agent': 'CapitolReceipts warm' } })).text();
    const urls = [...idx.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); const out = [];
    for (const u of urls) { try { const r = await get(u, 60000, { headers: { 'User-Agent': 'CapitolReceipts warm' } }); out.push(r.status); } catch { out.push(0); } }
    return { sitemaps: urls.length, statuses: out };
  },
};
module.exports = { jobs };
