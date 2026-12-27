// Elections hub, race page and outside-spending pages (ports of elections.js).
import { useEffect, useMemo, useState } from 'react';
import { dbAll, dbGet } from '../../lib/next-app/db';
import { M, RESADJ, competitive, daysToElection, lastName, leadPair, ord, pc, pviText, raceName, resShort, resTagText, splitOf, toWatch } from '../../lib/next-app/elections';
import { ST, fmtISO } from '../../lib/next-app/format';
import { loadHist } from '../../lib/next-app/hist';
import { median, pct } from '../../lib/next-app/member';
import { Env4, CandFace, RaceRow } from './Detail4';
import { Loading, NotFound } from './Detail';
import { CAT, Glance } from './Member';
import { Chev } from './MemberTabs';
import { PNav } from './Rankings';

const PCOL: Record<string, string> = { D: '#2557a8', R: '#c8323a', L: '#c9a227', G: '#3c8d4f', I: '#6b6f78' };
const PWORD: Record<string, string> = { D: 'Democrat', R: 'Republican', L: 'Libertarian', G: 'Green', I: 'Independent' };
const raceShort = (r: any) => r.o === 'S' ? `${r.st} Senate${r.sp ? ' special' : ''}` : `${r.st}-${r.d === 0 ? 'AL' : r.d}`;
export const ogName = (n: string) => n && n === n.toUpperCase() ? n.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Pac|Inc|Llc|Usa|Us|Afl|Cio|Gop)\b/g, (s) => s.toUpperCase()) : n;

function FeatCard({ r, byId }: { r: any; byId: Record<string, any> }) {
  const lead = leadPair(r);
  return <button className="fcard" data-race={r.id}><span className="fk">{raceName(r)}</span>
    <span className="fm">{lead.map((c, i) => <span key={i} style={{ display: 'contents' }}>{i === 1 && lead.length === 2 && <span className="fvs">vs</span>}<span className="fside"><CandFace c={c} size={58} byId={byId} /><b>{lastName(c.n)}</b><em className={'p-' + pc(c.p)}>{c.p === 'D' ? 'Dem.' : c.p === 'R' ? 'Rep.' : c.pl || 'Ind.'}{c.inc ? ' · inc.' : ''}</em></span></span>)}</span>
    <span className="ff"><span>{r.res ? resShort(r) : pviText(r.pvi)}</span>{r.res ? <span className={'rtag p-' + pc(r.res.p)}>{resTagText(r)}</span> : <b>{M(r.ot || 0)} <small>outside</small></b>}</span></button>;
}

let ogl: Promise<any[]> | null = null;
const loadOgList = () => ogl || (ogl = dbAll<any>('outside_groups?select=id,name,total&order=total.desc&limit=300').catch((e) => { ogl = null; throw e; }));

export function ElectionsPage({ env }: { env: Env4 }) {
  const R = env.races as any[] | null | undefined;
  const [mode, setMode] = useState('top'), [q, setQ] = useState(''), [lim, setLim] = useState(60), [est, setEst] = useState('AL');
  const [og, setOg] = useState<any[] | null>(null);
  useEffect(() => { let live = true; loadOgList().then((x) => live && setOg(x)).catch(() => {}); return () => { live = false; }; }, []);
  const days = daysToElection();
  const sen = R ? R.filter((r) => r.o === 'S') : [];
  const head = <><PNav title="2026 elections" onBack={env.onBack} /></>;
  const banner = <div className="lbanner bg-capitol elhero"><span className="billno">Election Day · Tuesday, Nov 3, 2026</span><h1>{days > 0 ? `${days} day${days === 1 ? '' : 's'} until the 2026 election` : days === 0 ? 'Election Day is today' : 'The 2026 election'}</h1><span>{days < 0 ? `All 435 House seats and ${R ? sen.length : 35} Senate seats were on the ballot. See who ran, who paid for it, and the incumbent's record.` : `All 435 House seats and ${R ? sen.length : 35} Senate seats are on the ballot. See who's running, who's paying for it, and the incumbent's record.`}</span></div>;
  if (!R) return <>{head}<div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>{banner}<div className="calm">Loading races…</div></div></>;
  const hou = R.filter((r) => r.o === 'H');
  const tot = R.reduce((a, r) => a + (r.rt || 0), 0), out = R.reduce((a, r) => a + (r.ot || 0), 0);
  const hs = splitOf(hou), ss = splitOf(sen), anyRes = R.some((r) => r.res);
  const ql = q.trim().toLowerCase();
  let list: any[];
  if (ql) list = R.filter((r) => (raceName(r) + ' ' + raceShort(r) + ' ' + r.c.map((c: any) => c.n).join(' ')).toLowerCase().includes(ql));
  else if (mode === 'senate') list = sen;
  else if (mode === 'flips') list = R.filter((r) => r.res && r.res.flip).sort((a, b) => (b.ot || 0) - (a.ot || 0));
  else if (mode === 'close') list = R.filter(competitive).sort((a, b) => (b.ot || 0) - (a.ot || 0));
  else if (mode === 'money') list = [...R].sort((a, b) => (b.rt + (b.ot || 0)) - (a.rt + (a.ot || 0)));
  else if (mode === 'state') list = R.filter((r) => r.st === est);
  else list = [...R].sort((a, b) => (b.ot || 0) - (a.ot || 0));
  const shown = list.slice(0, lim);
  const stOpts = Object.entries(ST).filter(([k]) => R.some((r) => r.st === k)).sort((a, b) => a[1].localeCompare(b[1]));
  const asOf = R.flatMap((r) => r.c.map((c: any) => c.thru)).filter(Boolean).map((d: string) => d.slice(6) + '-' + d.slice(0, 2) + '-' + d.slice(3, 5)).sort().at(-1);
  const modes: [string, string][] = [['top', 'Most outside money'], ...(anyRes ? [['flips', 'Changed party'] as [string, string]] : []), ['close', 'Competitive'], ['senate', 'Senate'], ['money', 'Most expensive'], ['state', 'By state']];
  const title = ql ? 'Matching races' : mode === 'flips' ? 'Seats that changed party' : mode === 'close' ? 'Competitive races' : mode === 'senate' ? 'Senate races' : mode === 'money' ? 'Most expensive races' : mode === 'state' ? ST[est] : 'Where outside groups are spending most';
  return <>{head}<div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>{banner}
    <section className="sec dash wide"><div className="dstats">
      <div className="dstat c-votes"><span className="dic">{CAT.votes.icon}</span><span className="dk">Races on the ballot</span><b className="dv">{R.length}</b><span className="ds">{sen.length} Senate · {hou.length} House</span></div>
      <div className="dstat c-confirm"><span className="dic">{CAT.confirm.icon}</span><span className="dk">Candidates</span><b className="dv">{ord(R.reduce((a, r) => a + r.c.length, 0))}</b><span className="ds">on general-election ballots</span></div>
      <div className="dstat c-money"><span className="dic">{CAT.money.icon}</span><span className="dk">Raised by candidates</span><b className="dv">{M(tot)}</b><span className="ds">through {asOf ? fmtISO(asOf) : 'latest filings'}</span></div>
      <div className="dstat c-influence"><span className="dic">{CAT.influence.icon}</span><span className="dk">Outside spending</span><b className="dv">{M(out)}</b><span className="ds">by super PACs and other groups</span></div>
    </div></section>
    {anyRes && !ql && <section className="sec wide"><div className="sh"><h2>The results</h2><button onClick={() => setMode('flips')}>Seats that changed party</button></div>
      <div className="splitgrid">{([['House', hs, hou.length], ['Senate seats won this year', ss, sen.length]] as [string, any, number][]).map(([t, x, n]) => <div className="splitcard" key={t}><div className="splitk">{t}</div>
        <div className="splitbar" role="img"><i className="p-D" style={{ flex: x.D }} /><i className="p-O" style={{ flex: x.O }} /><i className="p-R" style={{ flex: x.R }} /><i className="p-N" style={{ flex: x.n }} /></div>
        <div className="splitrow"><span><b className="p-D">{x.D}</b> Democratic</span>{x.O ? <span><b>{x.O}</b> other</span> : null}<span><b className="p-R">{x.R}</b> Republican</span></div>
        <div className="splitsub">{x.flipD + x.flipR ? `${x.flipD} flipped to Democrats, ${x.flipR} to Republicans. ` : ''}{x.n ? `${x.n} of ${n} not marked yet.` : 'All marked.'}</div></div>)}</div>
      <div className="cap">Winners as listed on Wikipedia from state results; sourced to state election offices. Races still being counted or headed to a runoff show no winner yet. Senate totals count only the {sen.length} seats on the ballot this year.</div></section>}
    {!ql && <section className="sec wide"><div className="sh"><h2>Races to watch</h2><button onClick={() => setMode('close')}>All competitive</button></div><div className="fgrid">{toWatch(R, 8).map((r) => <FeatCard key={r.id} r={r} byId={env.byId} />)}</div></section>}
    <section className="sec"><div className="sfield"><input className="search" type="search" placeholder="Search a state, district or candidate" value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} aria-label="Search races" /></div>
      <div className="seg" style={{ marginTop: 10 }}>{modes.map(([k, l]) => <button key={k} aria-pressed={mode === k} onClick={() => { setMode(k); setLim(60); }}>{l}</button>)}</div>
      {mode === 'state' && !ql && <select className="select" aria-label="State" style={{ marginTop: 10 }} value={est} onChange={(e) => setEst(e.target.value)}>{stOpts.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</section>
    <section className="sec wide"><div className="sh"><h2>{title}</h2><span className="cap" style={{ padding: 0 }}>{list.length}</span></div>
      <div className="group biglist">{shown.map((r) => <RaceRow key={r.id} r={r} byId={env.byId} />)}{!shown.length && <div className="empty">No races match.</div>}</div>
      {list.length > shown.length && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}
      <div className="cap">&quot;Competitive&quot; means the district leans 5 points or less toward one party, or outside groups have spent $2M+. Money figures are what each campaign reported to the Federal Election Commission; outside spending is reported by the groups themselves.</div></section>
    <section className="sec wide"><div className="sh"><h2>Biggest outside spenders</h2><button data-go="ogroups">See all</button></div><div className="group">{og ? og.slice(0, 6).map((g) => <button key={g.id} className="row plain" data-og={g.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span className="t" style={{ minWidth: 0 }}>{ogName(g.name)}</span><span className="val">{M(g.total)}</span><Chev /></button>) : <div className="empty">Loading…</div>}</div></section>
  </div></>;
}

export function RacePage({ id, env }: { id: string; env: Env4 }) {
  const [all, setAll] = useState(false);
  const [rc, setRc] = useState<any>(null);
  const R = env.races as any[] | null | undefined;
  useEffect(() => { loadHist().catch(() => {}); setRc(null); }, [id]);
  if (!R) return <Loading what="the race" onBack={env.onBack} />;
  const r = R.find((x) => x.id === id); if (!r) return <NotFound onBack={env.onBack} />;
  const byId = env.byId;
  const inc = (r.inc || []).map((i: any) => i.bg && byId[i.bg]).filter(Boolean);
  const after = daysToElection() < 0;
  const major = r.c.filter((c: any) => c.p === 'D' || c.p === 'R');
  const lead = major.length ? major.slice(0, 2) : r.c.slice(0, 2);
  const rest = r.c.filter((c: any) => !lead.includes(c));
  const thru = (c: any) => c.thru ? fmtISO(c.thru.slice(6) + '-' + c.thru.slice(0, 2) + '-' + c.thru.slice(3, 5)) : '';
  const Side = ({ c }: { c: any }) => { const m = c.bg && byId[c.bg]; return <div className="mside" style={{ ['--pc' as any]: PCOL[c.p] || PCOL.I }}>
    {m ? <button className="mphoto" data-p={m.id} aria-label={c.n}><CandFace c={c} size={96} byId={byId} /></button> : <div className="mphoto"><CandFace c={c} size={96} byId={byId} /></div>}
    <div className="mname">{c.n}</div><div className="mparty">{c.pl || PWORD[c.p] || ''}{c.inc ? ' · Incumbent' : ''}</div>
    {c.win ? <div className="mwon">Won{c.pc != null ? ` · ${c.pc}%` : ''}</div> : c.pc != null ? <div className="mpct">{c.pc}%</div> : null}
    <div className="mraised"><b>{c.r ? M(c.r) : '—'}</b><span>raised</span></div></div>; };
  const Card = ({ c }: { c: any }) => { const m = c.bg && byId[c.bg]; const sp = c.r ? Math.round((c.small || 0) / c.r * 100) : null;
    const facts = [sp != null && c.r ? `${sp}% from small donors (under $200)` : '', c.pac ? `${M(c.pac)} from PACs` : '', c.self > 1000 ? `${M(c.self)} of their own money` : '', c.debt > 1000 ? `${M(c.debt)} in debt` : ''].filter(Boolean);
    return <div className="ccard"><div className="cch"><CandFace c={c} size={40} byId={byId} /><div style={{ minWidth: 0 }}><div className="ccn">{c.n}</div><div className="ccp">{c.pl || PWORD[c.p] || ''}{c.inc ? ' · Incumbent' : ''}</div></div>{m ? <button className="link" data-p={m.id}>Profile ›</button> : null}</div>
      {c.fec && (c.r || c.thru) ? <><div className="ccm"><div><span>Raised</span><b>{M(c.r)}</b></div><div><span>Spent</span><b>{M(c.s)}</b></div><div><span>Cash left</span><b>{M(c.cash)}</b></div></div>
        {facts.length ? <div className="ccs">{facts.join(' · ')}</div> : null}
        <div className="ccf">Through {thru(c) || 'latest filing'} · <a href={`https://www.fec.gov/data/candidate/${c.fec}/?cycle=2026`} target="_blank" rel="noopener">FEC filings</a></div></> : <div className="ccs">No campaign finance reports filed with the FEC yet.</div>}</div>; };
  const per = lead.filter((c: any) => (c.for || 0) + (c.vs || 0) > 0);
  const omax = Math.max(1, ...per.map((c: any) => Math.max(c.for || 0, c.vs || 0)));
  const outAll: any[][] = r.out || [];
  const sub = [r.o === 'S' ? 'U.S. Senate' : 'U.S. House', pviText(r.pvi)].filter(Boolean).join(' · ');
  return <>
    <PNav title={raceShort(r)} onBack={env.onBack} />
    <div className="wrap racewrap" style={{ paddingTop: 'calc(var(--navh) + 14px)' }}>
      <header className="rhead lbanner bg-capitol" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 8, height: 'auto', minHeight: 170, padding: '20px 18px', boxSizing: 'border-box' }}><span className="rkick" style={{ display: 'block', position: 'static', flex: 'none', margin: 0, lineHeight: 1.4 }}>{r.res ? `${lastName(r.res.w)} won${r.res.flip ? ' · ' + (RESADJ[r.res.p] || '') + ' gain' : ''}` : after ? 'Nov 3, 2026' : `Election Day · Nov 3, 2026 · ${daysToElection()} days`}</span><h1 style={{ display: 'block', position: 'static', flex: 'none', margin: 0, lineHeight: 1.1, overflowWrap: 'anywhere' }}>{raceName(r)}</h1><p style={{ display: 'block', position: 'static', flex: 'none', margin: 0, lineHeight: 1.4 }}>{sub}</p></header>
      <section className={'matchup n' + lead.length}>{lead.map((c: any, i: number) => <span key={i} style={{ display: 'contents' }}>{i === 1 && lead.length === 2 && <span className="mvs">vs</span>}<Side c={c} /></span>)}</section>
      {rest.length > 0 && <div className="alsoran">Also on the ballot: {rest.map((c: any, i: number) => <span key={i}><span className="cdot" style={{ background: PCOL[c.p] || PCOL.I }} />{c.n}{c.pl ? <> <em>{c.pl}</em></> : null}</span>)}</div>}
      <div className="rstrip"><div><b>{M(r.rt || 0)}</b><span>raised by all candidates</span></div><div><b>{M(r.ot || 0)}</b><span>outside spending</span></div><div><b>{r.res ? lastName(r.res.w) : after ? 'Not marked' : 'Nov 3'}</b><span>{r.res ? (r.res.flip ? 'won, and the seat changed party' : 'won' + (r.res.m != null ? ' by ' + r.res.m.toFixed(1).replace(/\.0$/, '') + ' points' : '')) : after ? 'no winner listed yet; still counting or in a runoff' : 'polls close; results here after'}</span></div></div>
      <section className="sec wide"><div className="sh"><h2>The candidates&apos; money</h2></div><div className="ccards">{lead.map((c: any, i: number) => <Card key={i} c={c} />)}</div></section>
      {outAll.length > 0 && <section className="sec wide"><div className="sh"><h2>Outside spending</h2><span className="cap" style={{ padding: 0 }}>{M(r.ot || 0)}</span></div>
        {per.length > 0 && <div className="omgrid">{per.map((c: any, i: number) => <div className="omc" key={i}><div className="omh"><CandFace c={c} size={28} byId={byId} /><b>{c.n}</b></div>
          <div className="mbar"><span className="mn">Helping</span><span className="mt"><span style={{ width: `${((c.for || 0) / omax * 100).toFixed(1)}%`, background: 'var(--up,#1f7a3a)' }} /></span><b>{M(c.for || 0)}</b></div>
          <div className="mbar"><span className="mn">Attacking</span><span className="mt"><span style={{ width: `${((c.vs || 0) / omax * 100).toFixed(1)}%`, background: 'var(--dn,#b42318)' }} /></span><b>{M(c.vs || 0)}</b></div></div>)}</div>}
        <div className="group" style={{ marginTop: 12 }}>{outAll.slice(0, all ? 99 : 5).map(([n, sid, so, cn, a], i) => <button key={i} className="row plain" data-og={sid} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{ogName(n)}</span><br /><span className="s">{so === 'S' ? 'To help' : 'To attack'} {cn}</span></span><span className={'val ' + (so === 'S' ? 'up' : 'dn')}>{M(a)}</span><Chev /></button>)}</div>
        {outAll.length > 5 && !all && <button className="more" onClick={() => setAll(true)}>Show all {outAll.length} groups</button>}
        <div className="cap">Super PACs and other groups must report money they spend on ads and mail to help or attack a candidate. They can&apos;t coordinate with campaigns.</div></section>}
      {inc.length > 0 && <section className="sec"><div className="sh"><h2>The incumbent&apos;s record</h2></div>{inc.map((m: any) => <div key={m.id} className="group">
        <div className="row kv"><span className="k">Votes missed</span><span className="v">{m.missed == null ? '—' : pct(m.missed, 1)}</span></div>
        <div className="row kv"><span className="k">Votes with own party</span><span className="v">{m.unity == null ? '—' : pct(m.unity, 0)}</span></div>
        <div className="row kv"><span className="k">Stock trades since Jan 2025</span><span className="v">{ord(m.tradeN || 0)}{m.commTrades ? <> <small>({m.commTrades} tied to committees)</small></> : null}</span></div>
        <div className="row kv"><span className="k">In Congress since</span><span className="v">{m.since || '—'}</span></div>
        <button className="row plain" data-p={m.id} style={{ gridTemplateColumns: '1fr auto' }}><span>Full record for {m.name}</span><Chev /></button></div>)}</section>}
      <div className="note">From Federal Election Commission filings and state election offices&apos; candidate lists. {r.o === 'H' ? 'Some states redrew their districts for 2026, so a district may cover different areas than before. ' : ''}Candidate photos from Wikipedia and congressional portraits.</div>
    </div></>;
}

export function OgroupsPage({ env }: { env: Env4 }) {
  const [og, setOg] = useState<any[] | null>(null);
  useEffect(() => { let live = true; loadOgList().then((x) => live && setOg(x)).catch(() => {}); return () => { live = false; }; }, []);
  return <><PNav title="Outside spending" onBack={env.onBack} /><div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>
    <div className="lbanner bg-dusk pghero"><h1>Outside spending</h1><span>Super PACs, party committees and advocacy groups that spent money to help or attack 2026 candidates, ranked by how much they reported.</span></div>
    {og ? <div className="group">{og.map((g, i) => <button key={g.id} className="row" data-og={g.id} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}><span className="rank">{i + 1}</span><span className="t" style={{ minWidth: 0 }}>{ogName(g.name)}</span><span className="val">{M(g.total)}</span><Chev /></button>)}</div> : <div className="calm">Loading…</div>}</div></>;
}

export function OgPage({ id, env }: { id: string; env: Env4 }) {
  const [g, setG] = useState<any>('loading');
  const [pacs, setPacs] = useState<any>(null);
  const members = useMemo(() => Object.values(env.byId) as any[], [env.byId]);
  useEffect(() => { let live = true; dbGet<{ data: any }[]>('outside_groups?select=data&id=eq.' + encodeURIComponent(id)).then((r) => live && setG(r[0]?.data || 'missing')).catch(() => live && setG('missing')); loadHist().then((h) => live && setPacs(h.pacs)).catch(() => {}); return () => { live = false; }; }, [id]);
  if (g === 'loading') return <Loading what="this group" onBack={env.onBack} />;
  if (typeof g !== 'object') return <NotFound onBack={env.onBack} />;
  const sd = g.side || {}, sdT = (sd.D || 0) + (sd.R || 0) + (sd.O || 0) || 1;
  const lean = (sd.D || 0) / sdT >= 0.8 ? 'Almost all of it helped Democrats or attacked Republicans.' : (sd.R || 0) / sdT >= 0.8 ? 'Almost all of it helped Republicans or attacked Democrats.' : 'Its spending went to both sides.';
  return <>
    <PNav title={ogName(g.n)} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">Outside spending · 2026</span><h1 style={{ fontSize: g.n.length > 40 ? 24 : 30 }}>{ogName(g.n)}</h1></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Spent on 2026 races" val={M(g.tot)} sub="reported to the FEC" hot={false} /><Glance label="To help" val={M(g.for)} sub="candidates it backs" hot={false} /><Glance label="To attack" val={M(g.vs)} sub="candidates it opposes" hot={false} /></div>
      <section className="pe-card"><div className="pe-h">The short version</div><p>{ogName(g.n)} reported spending {M(g.tot)} on ads, mail and other outreach about 2026 congressional candidates. {lean}</p></section>
      <section className="sec"><div className="sh"><h2>Who benefited</h2></div><div className="group pad">{([['D', 'Democrats'], ['R', 'Republicans'], ['O', 'Others']] as [string, string][]).filter(([k]) => sd[k] > 0).map(([k, l]) => <div className="mbar" key={k}><span className="mn">{l}</span><span className="mt"><span style={{ width: `${(sd[k] / sdT * 100).toFixed(1)}%`, background: PCOL[k === 'O' ? 'I' : k] }} /></span><b>{Math.round(sd[k] / sdT * 100)}%</b></div>)}</div><div className="cap">Money spent to help a party&apos;s candidate or attack the other party&apos;s candidate counts toward that party.</div></section>
      <section className="sec"><div className="sh"><h2>Where the money went</h2></div><div className="group">{g.rows.map(([cid, nm, rid, so, a]: any[], i: number) => {
        const rr = rid && env.races?.find((x) => x.id === rid); const mb = !rid && cid && members.find((m) => m.fecId === cid);
        const at: any = rid ? { 'data-race': rid } : mb ? { 'data-p': mb.id } : {}; const has = !!(rid || mb);
        const T: any = has ? 'button' : 'div';
        return <T key={i} className="row plain" {...at} style={{ gridTemplateColumns: '1fr auto auto', ...(has ? {} : { cursor: 'default' }) }}><span style={{ minWidth: 0 }}><span className="t">{so === 'S' ? 'Helping' : 'Attacking'} {nm}</span><br /><span className="s">{rr ? raceName(rr) : 'Primary or other race'}</span></span><span className={'val ' + (so === 'S' ? 'up' : 'dn')}>{M(a)}</span>{has ? <Chev /> : <span />}</T>; })}</div></section>
      {pacs && pacs[id] && <section className="sec"><div className="group"><button className="row plain" data-pac={id} style={{ gridTemplateColumns: '1fr auto' }}><span>Its direct contributions to members of Congress</span><Chev /></button></div></section>}
      <div className="note">From independent expenditure reports filed with the Federal Election Commission. <a href={`https://www.fec.gov/data/committee/${id}/`} target="_blank" rel="noopener">See its FEC filings</a>.</div>
    </div></>;
}
void median;
