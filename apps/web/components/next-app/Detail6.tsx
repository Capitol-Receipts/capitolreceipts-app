// Stock, industries list and industry pages (ports of places.js stockPage, industriesScreen, industryPage).
import { useMemo, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { fmtISO } from '../../lib/next-app/format';
import { Mem } from '../../lib/next-app/member';
import { Env, Loading, NotFound, useHP } from './Detail';
import { useCompanies } from './Detail2';
import { PlRow, partyLine } from './Detail4';
import { Glance } from './Member';
import { Chev } from './MemberTabs';
import { useLoaded } from './NextApp';
import { PNav } from './Rankings';

export const INDUSTRIES = ['Finance & investing', 'Insurance', 'Real estate', 'Oil, gas & energy', 'Tech', 'Telecom & media', 'Hospitals & health care', 'Drug & medical companies', 'Defense & aerospace', 'Transportation', 'Farming & food', 'Construction', 'Lawyers & law firms', 'Education', 'Unions', 'Crypto'];
const IND_ISS: Record<string, string[]> = { 'Finance & investing': ['FIN', 'BAN', 'BNK'], 'Insurance': ['INS'], 'Real estate': ['HOU', 'RES'], 'Oil, gas & energy': ['FUE', 'ENG', 'UTI'], 'Tech': ['CPI', 'SCI', 'TEC'], 'Telecom & media': ['COM', 'TEC', 'MIA'],
  'Hospitals & health care': ['HCR', 'MMM', 'MED'], 'Drug & medical companies': ['PHA', 'MED', 'HCR'], 'Defense & aerospace': ['DEF', 'AER', 'HOM'], 'Transportation': ['TRA', 'AVI', 'AUT', 'RRR', 'TRU', 'MAR'],
  'Farming & food': ['AGR', 'FOO'], 'Construction': ['ROD', 'HOU'], 'Lawyers & law firms': ['TOR', 'LAW'], 'Education': ['EDU'], 'Unions': ['LBR'], 'Crypto': ['FIN'] };
const slugI = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');
const sumInd = (m: Mem, ind: string) => { const r = (m.industries || []).find((r: any[]) => r[0] === ind); return r ? r[1] + (r[2] || 0) : 0; };
const useTickInd = () => { const meta = useLoaded<{ key: string; value: Record<string, string[]> }>('app_meta?select=key,value&key=eq.tick_ind'); return meta ? (meta[0]?.value || {}) : null; };
const trades = (list: Mem[]) => { const out: [Mem, any[]][] = []; list.forEach((m) => (m.trades || []).forEach((t: any[]) => { if (t[2]) out.push([m, t]); })); return out; };

export function StockPage({ tk, env }: { tk: string; env: Env }) {
  const [lim, setLim] = useState(60);
  const ti = useTickInd();
  const co = useCompanies();
  const rows = useMemo(() => trades(env.list).filter(([, t]) => t[2] === tk).sort((a, b) => b[1][0].localeCompare(a[1][0])), [env.list, tk]);
  const name = (ti && ti[tk] && ti[tk][1]) || rows[0]?.[1][3] || tk;
  const ind = ti && ti[tk] ? ti[tk][0] : null;
  const ms = useMemo(() => {
    const mems: Record<string, { m: Mem; n: number; lo: number; hi: number; tied: boolean }> = {};
    rows.forEach(([m, t]) => { const x = (mems[m.id] = mems[m.id] || { m, n: 0, lo: 0, hi: 0, tied: false }); x.n++; x.lo += t[4] || 0; x.hi += t[5] || 0; x.tied = x.tied || !!t[7]; });
    return Object.values(mems).sort((a, b) => b.n - a.n);
  }, [rows]);
  const coId = co?.byTick[tk];
  const buys = rows.filter(([, t]) => !/Sell/.test(t[1])).length;
  return <>
    <PNav title={tk} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">Stock · {tk}</span><h1 style={{ fontSize: name.length > 34 ? 24 : 30 }}>{name}</h1>{ind && <div className="psub">{ind}</div>}</div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Members trading it" val={String(ms.length)} sub="since Jan 2025" hot={false} /><Glance label="Trades" val={ord(rows.length)} sub={`${buys} buys · ${rows.length - buys} sells`} hot={false} /><Glance label="Tied to committees" val={ord(rows.filter(([, t]) => t[7]).length)} sub="trades" hot={false} /></div>
      {coId && <section className="sec"><div className="group"><button className="row plain" data-co={coId} style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">The company in Washington</span><br /><span className="s">Its PAC, lobbying and federal contracts</span></span><Chev /></button></div></section>}
      <section className="sec"><div className="sh"><h2>Who traded it</h2></div><div className="group">{ms.length ? ms.map((x) => <PlRow key={x.m.id} m={x.m} right={`${x.n} trade${x.n > 1 ? 's' : ''} ${M(x.lo)}–${M(x.hi)}`} sub={partyLine(x.m) + (x.tied ? ' · its committee oversees this industry' : '')} />) : <div className="empty">No trades reported.</div>}</div></section>
      <section className="sec"><div className="sh"><h2>Every trade</h2></div><div className="group">{rows.slice(0, lim).map(([m, t], i) => <button key={i} className="row plain" data-p={m.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{m.name} {/Sell/.test(t[1]) ? 'sold' : 'bought'}</span><br /><span className="s">{fmtISO(t[0])}{t[6] && t[6] !== 'Self' ? ' · ' + t[6] : ''}</span></span><span className="val">{M(t[4])}–{M(t[5])}</span><Chev /></button>)}</div>
        {rows.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}
        <div className="cap">Members report trades by themselves, a spouse or dependent children within 45 days, as ranges rather than exact amounts.</div></section>
      <div className="note">From House and Senate periodic transaction reports.</div>
    </div></>;
}

export function IndustriesPage({ env }: { env: Env }) {
  return <>
    <PNav title="Industries" onBack={env.onBack} />
    <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>
      <div className="lbanner bg-capitol pghero"><h1>Industries</h1><span>Campaign money, stock trades and lobbying by industry, using the same rules for everyone.</span></div>
      <section className="sec"><div className="group">{INDUSTRIES.map((i) => <button key={i} className="row plain" data-ind={slugI(i)} style={{ gridTemplateColumns: '1fr auto auto' }}><span className="t">{i}</span><span className="val">{M(env.list.reduce((a, m) => a + sumInd(m, i), 0))}</span><Chev /></button>)}</div><div className="cap">Amounts are 2025–26 gifts to current members from people who work in each industry and its PACs.</div></section>
    </div></>;
}

export function IndustryPage({ slug, env }: { slug: string; env: Env }) {
  const { G } = useHP();
  const ti = useTickInd();
  const ind = INDUSTRIES.find((i) => slugI(i) === slug);
  if (!ind) return <NotFound onBack={env.onBack} />;
  if (!G) return <Loading what="industry records" onBack={env.onBack} />;
  const rec = env.list.map((m) => [m, sumInd(m, ind)] as [Mem, number]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const tot = rec.reduce((a, x) => a + x[1], 0);
  const sp: Record<string, number> = {}; rec.forEach(([m, v]) => { sp[m.party] = (sp[m.party] || 0) + v; });
  const spT = Object.values(sp).reduce((a, b) => a + b, 0) || 1;
  const tr = ti ? trades(env.list).filter(([, t]) => ti[t[2]] && ti[t[2]][0] === ind) : [];
  const tk: Record<string, { n: number; mem: Set<string> }> = {}; tr.forEach(([m, t]) => { const x = (tk[t[2]] = tk[t[2]] || { n: 0, mem: new Set() }); x.n++; x.mem.add(m.id); });
  const tops = Object.entries(tk).sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  const tm: Record<string, number> = {}; tr.forEach(([m]) => { tm[m.id] = (tm[m.id] || 0) + 1; });
  const topT = Object.entries(tm).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const iss = IND_ISS[ind] || [];
  const lob = Object.entries(G.clients || {}).filter(([, c]: [string, any]) => (c.iss || []).some((r: any[]) => iss.includes(r[0]))).sort((a: any, b: any) => b[1].spend - a[1].spend).slice(0, 10) as [string, any][];
  const PC: Record<string, string> = { D: '#2557a8', R: '#c8323a', I: '#6b6f78' };
  return <>
    <PNav title={ind} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">Industry</span><h1>{ind}</h1></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Given to Congress" val={M(tot)} sub="2025–26" hot={false} /><Glance label="Stock trades" val={ti ? ord(tr.length) : '—'} sub="by members since 2025" hot={false} /><Glance label="Members funded" val={ord(rec.length)} sub="current members" hot={false} /></div>
      <section className="sec"><div className="sh"><h2>Which party gets the money</h2></div><div className="group pad">{([['D', 'Democrats'], ['R', 'Republicans'], ['I', 'Independents']] as const).filter(([k]) => sp[k] > 0).map(([k, l]) => <div className="mbar" key={k}><span className="mn">{l}</span><span className="mt"><span style={{ width: (sp[k] / spT * 100).toFixed(1) + '%', background: PC[k] }} /></span><b>{Math.round(sp[k] / spT * 100)}%</b></div>)}</div></section>
      <section className="sec"><div className="sh"><h2>Biggest recipients</h2></div><div className="group">{rec.slice(0, 10).map(([m, v]) => <PlRow key={m.id} m={m} right={M(v)} />)}</div></section>
      {tops.length > 0 && <section className="sec"><div className="sh"><h2>Most-traded stocks in this industry</h2></div><div className="group">{tops.map(([k, v]) => <button key={k} className="row plain" data-stock={k} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{k}</span><br /><span className="s">{(ti && ti[k] && ti[k][1]) || ''}</span></span><span className="val">{v.n} trades<small> · {v.mem.size} members</small></span><Chev /></button>)}</div></section>}
      {topT.length > 0 && <section className="sec"><div className="sh"><h2>Members trading it most</h2></div><div className="group">{topT.map(([id, n]) => env.byId[id] && <PlRow key={id} m={env.byId[id]} right={`${n} trades`} />)}</div></section>}
      {lob.length > 0 && <section className="sec"><div className="sh"><h2>Biggest lobbying spenders on its issues</h2></div><div className="group">{lob.map(([k, c]) => <button key={k} className="row plain" data-lob={k} style={{ gridTemplateColumns: '1fr auto auto' }}><span className="t" style={{ minWidth: 0 }}>{c.n}</span><span className="val">{M(c.spend)}</span><Chev /></button>)}</div></section>}
      <div className="note">Industries come from donors' listed employers and companies' SEC industry codes. Lobbying is matched by the issue areas groups report.</div>
    </div></>;
}
