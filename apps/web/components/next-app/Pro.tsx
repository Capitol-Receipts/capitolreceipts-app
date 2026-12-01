'use client';
// Pro, conflict radar, stock picks vs S&P, your stocks in Congress (ports of pro.js / pro2.js).
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO } from '../../lib/next-app/format';
import { pct, type Mem } from '../../lib/next-app/member';
import { useAuth } from '../../lib/next-app/auth';
import { Env } from './Detail';
import { Shell } from './Detail9';
import { Face, Glance } from './Member';
import { Chev } from './MemberTabs';

const SB = { url: 'https://hxgckcriehvrolwnabpd.supabase.co', key: 'sb_publishable_jiwF5q1sFMuaGXLKg6FKAQ_3rCjcZ1J' };
const PRICE = { m: 5.99, y: 39.99 }, BIG = 250001;
const IC: Record<string, string> = {
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18.5 5.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 19.5c.9-3 3.4-4.6 6.5-4.6s5.6 1.6 6.5 4.6"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.6c1.6.7 2.6 2.2 3 4.9"/>',
  down: '<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  chart: '<path d="M3 20h18"/><path d="M5 16l5-5 4 3 6-7"/><path d="M15 7h5v5"/>',
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  bag: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A2 2 0 0 1 10.5 3.5h3a2 2 0 0 1 2 2V7M3 12.5h18"/>',
};
const Pi = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: IC[n] }} />;
const FEATS: [string, string, string][] = [
  ['bell', 'Same-day alerts', 'An email within hours of a new trade report, instead of a weekly summary. Prefer one email a day? You can switch.'],
  ['doc', 'Bill watchlist', 'Follow any bill. We email you when it moves, gets a vote, or more groups lobby on it.'],
  ['chart', 'Stock picks vs the S&P 500', 'How every member’s stock purchases have done against the market since January 2025.'],
  ['eye', 'Stock watchlist', 'Pick any stocks. We tell you when anyone in Congress trades them, and show who already does.'],
  ['radar', 'Conflict radar', 'Every trade tied to a member’s own committees, plus every trade over $250K, across all of Congress.'],
  ['mail', 'Weekly briefing', 'Each Friday: the week’s biggest trades, closest votes, new laws and lobbying fights.'],
  ['down', 'Download the data', 'Spreadsheets of members, trades, PACs, lobbying, companies, bills, donors and votes.'],
  ['users', 'Unlimited follows', 'Free accounts follow up to 5 people.'],
];
const Badge = () => <span className="probadge">PRO</span>;
const Feats = () => <div className="pfeats">{FEATS.map(([i, t, d]) => <div key={t} className="pfeat"><span className="pfi"><Pi n={i} /></span><span><b>{t}</b><span>{d}</span></span></div>)}</div>;
const daysLeft = (iso?: string) => Math.max(0, Math.ceil((+new Date(iso || 0) - Date.now()) / 864e5));
const pctS = (x?: number | null, d = 0) => x == null || isNaN(x) ? '—' : (x > 0 ? '+' : '') + (x * 100).toFixed(d) + '%';

export function PlanPicker() {
  const { plan, user, askSignIn, client } = useAuth();
  const [cycle, setCycle] = useState<'y' | 'm'>('y'), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const used = !!plan?.trial_used, y = cycle === 'y';
  const save = Math.round((1 - PRICE.y / (PRICE.m * 12)) * 100);
  const go = async (action: 'checkout' | 'portal', trial: boolean) => {
    if (!user || !client) return askSignIn('up', 'Create a free account first, then pick your plan.');
    setBusy(true); setMsg('Opening secure checkout…');
    try {
      const { data: { session } } = await client.auth.getSession();
      if (!session) { setMsg(''); return askSignIn('in', 'Your sign-in expired. Sign in again to continue.'); }
      const r = await fetch(SB.url + '/functions/v1/billing', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SB.key, Authorization: 'Bearer ' + session.access_token }, body: JSON.stringify({ action, trial, cycle, back: location.origin + '/next?m=pro:page' }) });
      const j = await r.json().catch(() => ({}));
      if (j.url) { location.href = j.url; return; }
      setMsg(j.error === 'not_configured' ? 'Card payments are being switched on. Try again shortly.' : j.error === 'no_billing' ? 'There’s no card billing on this account yet.' : 'Checkout didn’t open. Try again in a moment.');
    } catch { setMsg('Checkout didn’t open. Try again in a moment.'); }
    finally { setBusy(false); }
  };
  return <div className="ppick"><div className="pplans" role="radiogroup" aria-label="Billing">
    <button role="radio" aria-checked={y} onClick={() => setCycle('y')}><span className="pn">Yearly <em>Save {save}%</em></span><b>${PRICE.y}<small>/year</small></b><span className="ps">${(PRICE.y / 12).toFixed(2)} a month</span></button>
    <button role="radio" aria-checked={!y} onClick={() => setCycle('m')}><span className="pn">Monthly</span><b>${PRICE.m}<small>/month</small></b><span className="ps">Cancel anytime</span></button></div>
    {used ? <button className="pcta" disabled={busy} onClick={() => go('checkout', false)}>Subscribe · ${y ? PRICE.y + '/year' : PRICE.m + '/month'}</button> : <button className="pcta" disabled={busy} onClick={() => go('checkout', true)}>Start your free trial</button>}
    <div className="pfine" role="status">{msg || (used ? 'Secure checkout. Cancel anytime.' : `14 days free, then $${y ? PRICE.y + ' a year' : PRICE.m + ' a month'}. Card required; you won’t be charged if you cancel during your free trial.`)}</div></div>;
}

function Lock({ rows, total, why }: { rows: ReactNode; total: number; why: string }) {
  const { askSignIn, user } = useAuth();
  return <div className="plock"><div className="pblur" aria-hidden="true">{rows}</div><div className="plockin"><span className="pfi"><Pi n="lock" /></span><b>{why.replace('#', ord(total))}</b><span>Pro shows everything and emails you new flags the morning they’re filed.</span><button className="pcta sm" data-gopro onClick={(e) => { if (!user) { e.stopPropagation(); askSignIn('up', 'Create a free account, then try Pro free for 14 days.'); } }}>Try Pro free for 14 days</button></div></div>;
}

function Watch() {
  const { stocks, watch, unwatch, isPro } = useAuth();
  const [t, setT] = useState('');
  const add = (e: FormEvent) => { e.preventDefault(); watch(t); setT(''); };
  return <section className="sec"><div className="sh"><h2>Stocks you watch</h2>{isPro ? null : <Badge />}</div><div className="group pad">
    <form className="wadd" onSubmit={add}><input value={t} onChange={(e) => setT(e.target.value)} placeholder="Add a ticker, like NVDA" autoComplete="off" autoCapitalize="characters" maxLength={8} aria-label="Stock ticker" /><button type="submit">Add</button></form>
    {stocks.length ? <div className="wchips">{stocks.map((s) => <span key={s} className="wchip"><button className="wgo" data-stock={s}>{s}</button><button className="wx" onClick={() => unwatch(s)} aria-label={`Stop watching ${s}`}>×</button></span>)}</div> : <p className="s" style={{ margin: '10px 0 0', color: 'var(--soft)', fontSize: 14 }}>You’ll get an alert when any member of Congress trades a stock on this list.</p>}</div></section>;
}

export function ProPage({ env }: { env: Env }) {
  const { plan, isPro, user, ready } = useAuth();
  const trial = plan?.status === 'trialing';
  return <Shell title="Pro" bg="bg-dusk" env={env} sub="Every record stays free. Pro watches Congress for you and tells you what changed.">
    {isPro && <div className="pstat"><span className="pstat-ic"><svg viewBox="0 0 24 24" fill="currentColor"><path d={/d="([^"]+)"/.exec(IC.star)![1]} /></svg></span><span><b>{trial ? `Pro free trial · ${daysLeft(plan?.trial_ends)} day${daysLeft(plan?.trial_ends) === 1 ? '' : 's'} left` : 'You have Pro'}</b><span>{trial ? 'Pick a plan any time to keep it after your trial.' : plan?.period_end ? `Renews ${fmtISO(String(plan.period_end).slice(0, 10))}` : 'Thanks for supporting nonpartisan records.'}</span></span></div>}
    {(!isPro || trial) && <section className="sec"><div className="pcard"><PlanPicker /></div></section>}
    <section className="sec"><div className="sh"><h2>What you get</h2></div><Feats /></section>
    <section className="sec"><div className="group"><button className="row plain" data-xpro="radar" style={{ gridTemplateColumns: 'auto 1fr auto' }}><span className="pfi sm"><Pi n="radar" /></span><span><span className="t">Open the conflict radar</span><br /><span className="s">Newly reported trades worth a second look</span></span><Chev /></button>
      <button className="row plain" data-xpro="perf" style={{ gridTemplateColumns: 'auto 1fr auto' }}><span className="pfi sm"><Pi n="chart" /></span><span><span className="t">Stock picks vs the S&amp;P 500</span><br /><span className="s">Who beats the market</span></span><Chev /></button>
      <button className="row plain" data-xpro="mystocks" style={{ gridTemplateColumns: 'auto 1fr auto' }}><span className="pfi sm"><Pi n="bag" /></span><span><span className="t">Your stocks in Congress</span><br /><span className="s">Who trades what you own</span></span><Chev /></button></div></section>
    {ready && user ? <Watch /> : null}
    <div className="cap">Prices in US dollars. Cancel anytime from this page. Members report trades in ranges, up to 45 days after the trade; a committee link means the company’s industry falls under a committee the member sits on, which isn’t proof of wrongdoing.</div>
  </Shell>;
}

type Trade = { member_id: string; name: string; party: string; kind: string; ticker?: string; asset?: string; lo: number; hi: number; owner?: string; comm?: string; first_seen: string; tdate: string };
const verb = (k: string) => /Sell/i.test(k) ? 'sold' : /Exchange/i.test(k) ? 'exchanged' : 'bought';
const assetName = (t: Trade) => { const a = (t.asset || t.ticker || 'stock').split(' - ')[0].replace(/\s*\(The\)/i, '').replace(/\s*\([A-Z.\-]{1,8}\)\s*$/, '').replace(/\b(New\s+)?(Common|Ordinary|Class [A-Z]|Series [A-Z])\b.*$/i, '').replace(/[,\s]+(Inc|Corp|Corporation|Co|Ltd|plc|Incorporated|Holdings|Company)\.?\s*$/i, '').trim(); return (a || t.ticker || 'stock').slice(0, 48); };

export function RadarPage({ env }: { env: Env }) {
  const { isPro } = useAuth();
  const [feed, setFeed] = useState<Trade[] | null>(null), [err, setErr] = useState(false), [mode, setMode] = useState('all'), [lim, setLim] = useState(60);
  useEffect(() => { dbGet<Trade[]>(`trade_feed?select=member_id,name,party,state,chamber,district,tdate,kind,ticker,asset,lo,hi,owner,comm,first_seen&or=(comm.not.is.null,hi.gte.${BIG})&order=first_seen.desc,tdate.desc&limit=400`).then(setFeed).catch(() => setErr(true)); }, []);
  const Row = ({ t }: { t: Trade }) => { const m = env.byId[t.member_id]; return <button className="row rrow" data-p={t.member_id}>{m ? <Face m={m} size={40} /> : <span className={'av ' + (t.party || 'N')[0]} style={{ width: 40, height: 40 }}>{(t.name || '?')[0]}</span>}
    <span style={{ minWidth: 0 }}><span className="t">{m ? m.name : t.name} {verb(t.kind)} {assetName(t)}{t.ticker ? <> <span className="tk">{t.ticker}</span></> : null}</span><br /><span className="s">Reported {fmtISO(String(t.first_seen).slice(0, 10))} · traded {fmtISO(t.tdate)}{t.owner && t.owner !== 'Self' ? ' · ' + t.owner : ''}</span>{t.comm ? <span className="rflag">Their committee oversees {t.comm.toLowerCase()}</span> : null}</span><span className="val">{M(+t.lo)}–{M(+t.hi)}</span></button>; };
  const all = feed || [];
  const list = all.filter((t) => mode === 'comm' ? t.comm : mode === 'big' ? +t.hi >= BIG : true);
  const wk = all.filter((t) => Date.now() - +new Date(t.first_seen) < 30 * 864e5).length;
  const shown = isPro ? list.slice(0, lim) : list.slice(0, 3);
  return <Shell title="Conflict radar" bg="bg-capitol" env={env} sub="Newly reported trades by members of Congress in industries their own committees oversee, and every trade over $250K.">
    <div className="glance rglance"><Glance label="Last 30 days" val={ord(wk)} sub="newly flagged" hot={false} /><Glance label="Committee-linked" val={ord(all.filter((t) => t.comm).length)} sub="in the radar" hot={false} /><Glance label="Over $250K" val={ord(all.filter((t) => +t.hi >= BIG).length)} sub="in the radar" hot={false} /></div>
    <div className="rbar"><div className="rseg" role="group">{[['all', 'Everything flagged'], ['comm', 'Committee-linked'], ['big', 'Over $250K']].map(([k, l]) => <button key={k} aria-pressed={k === mode} onClick={() => setMode(k)}>{l}</button>)}</div></div>
    {err ? <div className="calm">Couldn’t load the radar. Try reloading.</div> : !feed ? <div className="calm">Loading the radar…</div> : <>
      <div className="group" style={{ marginTop: 10 }}>{shown.map((t, i) => <Row key={i} t={t} />)}{!shown.length && <div className="empty">Nothing flagged yet.</div>}</div>
      {isPro ? list.length > lim && <button className="more" onClick={() => setLim(lim + 100)}>Show {Math.min(list.length - lim, 100)} more</button> : <Lock total={Math.max(0, list.length - 3)} why="# more on the radar" rows={list.slice(3, 6).map((t, i) => <Row key={i} t={t} />)} />}</>}
    <div className="cap">From House and Senate periodic transaction reports. “Reported” is the day the filing showed up in public records. A committee link means the company’s industry falls under a committee the member sits on; it isn’t proof of wrongdoing.</div>
  </Shell>;
}

type Perf = { n: number; ret: number; spx: number; ex: number };
export function PerfPage({ env }: { env: Env }) {
  const { isPro } = useAuth();
  const [p, setP] = useState<{ m: Record<string, Perf>; asOf?: string } | null>(null), [err, setErr] = useState(false);
  const [ch, setCh] = useState('all'), [sort, setSort] = useState('ex'), [lim, setLim] = useState(60);
  useEffect(() => { dbGet<{ value: any }[]>('app_meta?select=key,value&key=eq.perf').then((r) => setP(r[0]?.value || { m: {} })).catch(() => setErr(true)); }, []);
  const rows = useMemo(() => Object.entries(p?.m || {}).filter(([id, r]) => env.byId[id] && r.n >= 5 && (ch === 'all' || env.byId[id].chamber === ch)).map(([id, r]) => [env.byId[id], r] as [Mem, Perf]).sort((a, b) => sort === 'ret' ? b[1].ret - a[1].ret : sort === 'n' ? b[1].n - a[1].n : b[1].ex - a[1].ex), [p, ch, sort, env.byId]);
  const beat = rows.filter(([, r]) => r.ex > 0).length;
  const R = ({ m, r }: { m: Mem; r: Perf }) => <button className="row" data-p={m.id}><Face m={m} size={40} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{m.party} · {m.chamber === 'Senate' ? m.stateName : m.state}</span></span><span className={'pperf ' + (r.ex >= 0 ? 'up' : 'dn')}><b>{pctS(r.ret)}</b><small>vs {pctS(r.spx)} S&amp;P · {r.n} buys</small></span></button>;
  const shown = isPro ? rows.slice(0, lim) : rows.slice(0, 3);
  return <Shell title="Who beats the market?" bg="bg-capitol" env={env} sub="How each member’s stock purchases since January 2025 have done, compared with the S&P 500 over the same days.">
    {!p ? <div className="calm">{err ? 'Couldn’t load this. Try reloading.' : 'Loading…'}</div> : !rows.length ? <div className="calm">Results appear after the next data update. Check back tomorrow.</div> : <>
      <div className="glance"><Glance label="Members scored" val={ord(rows.length)} sub="5+ priced purchases" hot={false} /><Glance label="Beat the S&P 500" val={ord(beat)} sub={pct(beat / rows.length) + ' of them'} hot={false} /><Glance label="Prices as of" val={fmtISO(p.asOf)} sub="daily closes" hot={false} /></div>
      <div className="seg" role="group" style={{ marginTop: 14 }}>{[['all', 'All'], ['House', 'House'], ['Senate', 'Senate']].map(([k, l]) => <button key={k} aria-pressed={ch === k} onClick={() => setCh(k)}>{l}</button>)}</div>
      <div className="chipsrow" style={{ marginTop: 10 }}>{[['ex', 'Most above the S&P'], ['ret', 'Highest return'], ['n', 'Most purchases']].map(([k, l]) => <button key={k} aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}</div>
      <section className="sec"><div className="group">{shown.map(([m, r]) => <R key={m.id} m={m} r={r} />)}</div>
        {isPro ? rows.length > lim && <button className="more" onClick={() => setLim(lim + 100)}>Show {Math.min(rows.length - lim, 100)} more</button> : <Lock total={rows.length} why="See all # members with Pro" rows={rows.slice(3, 6).map(([m, r]) => <R key={m.id} m={m} r={r} />)} />}</section></>}
    <div className="cap">Each purchase counts from its trade-date closing price to the latest close, weighted by the middle of the reported dollar range, and is compared with SPY (an S&amp;P 500 fund) over exactly the same days. Trades without a stock ticker (funds, bonds, private companies) aren’t included. Past results say nothing about future ones, and none of this is investment advice.</div>
  </Shell>;
}

export function MyStocksPage({ env }: { env: Env }) {
  const { isPro, stocks, watch, ready, user } = useAuth();
  const [t, setT] = useState('');
  const [all, setAll] = useState<[Mem, any[]][] | null>(null);
  useEffect(() => {
    if (!isPro) return;
    dbGet<{ value: Record<string, any[][]> }[]>('app_meta?select=key,value&key=eq.trades_all').then((r) => { const out: [Mem, any[]][] = []; Object.entries(r[0]?.value || {}).forEach(([id, ts]) => { const m = env.byId[id]; if (m) ts.forEach((x) => { if (x[0] >= '2025-01-01' && x[2]) out.push([m, x]); }); }); setAll(out); }).catch(() => setAll([]));
  }, [isPro, env.byId]);
  const by = useMemo(() => { const b: Record<string, [Mem, any[]][]> = {}; (all || []).forEach((x) => { (b[x[1][2]] = b[x[1][2]] || []).push(x); }); return b; }, [all]);
  const traded = stocks.filter((s) => by[s]).length;
  const Card = ({ tk }: { tk: string }) => {
    const ts = (by[tk] || []).slice().sort((a, b) => b[1][0].localeCompare(a[1][0]));
    if (!ts.length) return <div className="group pad mst"><div className="msh"><b>{tk}</b><span>No trades by members of Congress since January 2025</span></div></div>;
    const who = new Set(ts.map((x) => x[0].id)), buys = ts.filter((x) => x[1][1] === 'Buy').length, sells = ts.filter((x) => /^Sell/.test(x[1][1])).length;
    return <div className="group mst"><button className="row plain msh" data-stock={tk} style={{ gridTemplateColumns: '1fr auto' }}><span><b>{tk}</b><br /><span className="s">{who.size} member{who.size === 1 ? '' : 's'} · {buys} buy{buys === 1 ? '' : 's'}, {sells} sale{sells === 1 ? '' : 's'} since Jan 2025</span></span><Chev /></button>
      {ts.slice(0, 4).map(([m, x], i) => <button key={i} className="row" data-p={m.id}><Face m={m} size={36} /><span style={{ minWidth: 0 }}><span className="t">{m.name} {/^Sell/.test(x[1]) ? 'sold' : x[1] === 'Buy' ? 'bought' : 'traded'}</span><br /><span className="s">{fmtISO(x[0])}{x[6] && x[6] !== 'Self' ? ' · ' + x[6] : ''}</span></span><span className="val">{M(x[4])}–{M(x[5] || x[4])}</span></button>)}</div>;
  };
  return <Shell title="Your stocks" bg="bg-dusk" env={env} sub="Add the stocks you hold. See who in Congress trades them, and get an email when someone does.">
    <section className="sec"><div className="group pad"><form className="wadd" onSubmit={(e) => { e.preventDefault(); watch(t); setT(''); }}><input value={t} onChange={(e) => setT(e.target.value)} placeholder="Add a ticker, like AAPL" autoComplete="off" autoCapitalize="characters" maxLength={8} aria-label="Stock ticker" /><button type="submit">Add</button></form>
      {stocks.length > 0 && isPro && all && <p className="s" style={{ margin: '10px 0 0', color: 'var(--soft)' }}>{traded} of your {stocks.length} stock{stocks.length === 1 ? '' : 's'} {traded === 1 ? 'was' : 'were'} traded by members of Congress since January 2025.</p>}</div></section>
    {ready && !user ? <section className="sec"><div className="group pad" style={{ textAlign: 'center' }}>Sign in to add your stocks.</div></section> : isPro ? stocks.map((s) => <Card key={s} tk={s} />) : <section className="sec"><div className="group pad" style={{ textAlign: 'center' }}><span className="pfi" style={{ margin: '0 auto 8px' }}><Pi n="lock" /></span><p style={{ margin: '0 0 12px' }}><b>Part of Pro.</b> Add your stocks, see who in Congress trades them, and get an email when someone does.</p><button className="pcta sm" data-xpro="pro">Try Pro free for 14 days</button></div></section>}
    <div className="cap">From House and Senate trade reports. Members report trades in ranges, up to 45 days after the trade. We only keep the tickers you add; nothing about your actual holdings or amounts.</div>
  </Shell>;
}
