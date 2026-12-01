// Company and PAC pages (ports of companies.js and pacs.js).
import { ReactNode, useEffect, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { CoRow, Hist, billStatus, bkParse, loadCompanies, loadCompany } from '../../lib/next-app/hist';
import { Mem, PN, billName, pct } from '../../lib/next-app/member';
import { Env, Loading, useFull, MemRow, NotFound, PastRow, initialsFace, useHP } from './Detail';
import { Glance } from './Member';
import { Cap, Chev, HBars, Sec } from './MemberTabs';
import { PNav } from './Rankings';
import { Face } from './Member';

export function useCompanies() {
  const [c, setC] = useState<Awaited<ReturnType<typeof loadCompanies>> | null>(null);
  useEffect(() => { let live = true; loadCompanies().then((x) => live && setC(x)).catch(() => {}); return () => { live = false; }; }, []);
  return c;
}
const partyLine = (m: Mem) => `${m.partyName} · ${m.chamber === 'Senate' ? 'Senator' : m.delegate ? 'Delegate' : 'Rep.'} · ${m.chamber === 'Senate' ? m.stateName : m.state + (m.district ? '-' + m.district : '')}`;
const PARTYC: Record<string, string> = { D: 'var(--D, #2557a8)', R: 'var(--R, #c8323a)', I: '#6b6f78' };

export function PacPerson({ bg, right, sub, env, H }: { bg: string; right: string; sub?: string; env: Env; H: Hist | null }) {
  const m = env.byId[bg];
  if (m) return <button className="row" data-p={bg} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}><Face m={m} size={40} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{partyLine(m)}{sub ? ' · ' + sub : ''}</span></span><span className="val">{right}</span><Chev /></button>;
  const p = H && (H.HP[bg] || H.current[bg]);
  if (p) return <button className="row" data-hp={bg} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}>{initialsFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc, 40)}<span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{[PN[p.pc] || p.lp || '', p.firstY && p.lastY ? `${p.firstY}–${Math.min(p.lastY, 2026)}` : ''].filter(Boolean).join(' · ')}{sub ? ' · ' + sub : ''}</span></span><span className="val">{right}</span><Chev /></button>;
  return null;
}

export function CompanyPage({ id, env }: { id: string; env: Env }) {
  const { H, G } = useHP();
  const [c, setC] = useState<any>(undefined);
  const [lim, setLim] = useState(12);
  useEffect(() => { let live = true; loadCompany(id).then((x) => live && setC(x)).catch(() => live && setC(null)); return () => { live = false; }; }, [id]);
  if (c === undefined) return <Loading what="this company" onBack={env.onBack} />;
  if (!c) return <><PNav title="" onBack={env.onBack} /><div className="wrap"><div className="empty">Company not found.</div></div></>;
  const gov = c.gov && c.gov.amt ? c.gov : null;
  const traders = c.tr.length;
  const sp = c.pacSp || {}, spT = (sp.D || 0) + (sp.R || 0) + (sp.I || 0);
  const lean = spT ? ((sp.D || 0) / spT >= 0.65 ? 'mostly to Democrats' : (sp.R || 0) / spT >= 0.65 ? 'mostly to Republicans' : 'to both parties') : '';
  const sentences = [
    c.lobS ? `${c.n} reported spending ${M(c.lobS)} on lobbying since July 2025${c.lobN ? `, using ${c.lobN} lobbyists` : ''}.` : '',
    c.pacT ? `Its PAC has given ${M(c.pacT)} to members of Congress since 1980, ${lean}.` : '',
    traders ? `${traders} current member${traders > 1 ? 's' : ''} of Congress reported ${ord(c.trN)} trade${c.trN > 1 ? 's' : ''} in its stock since January 2025${c.trTied ? `, ${c.trTied} by members whose committees oversee its industry` : ''}.` : '',
    gov ? `It received ${M(gov.amt)} in federal contracts and grants in the last two fiscal years.` : '',
  ].filter(Boolean);
  const issue = (k: string) => G?.issue[k] || k;
  return <>
    <PNav title={c.n} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">Company{c.ticks.length ? ' · ' + c.ticks.join(' · ') : ''}</span><h1 style={{ fontSize: c.n.length > 34 ? 26 : 32 }}>{c.n}</h1>{c.sic ? <div className="psub">{c.sic}</div> : null}</div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Lobbying" val={c.lobS ? M(c.lobS) : '—'} sub="since Jul 2025" hot={false} /><Glance label="PAC giving" val={c.pacT ? M(c.pacT) : '—'} sub="to Congress since 1980" hot={false} /><Glance label="Federal contracts" val={gov ? M(gov.amt) : '—'} sub="FY2025–26" hot={false} /></div>
      {sentences.length > 0 && <section className="pe-card"><div className="pe-h">The short version</div><p>{sentences.map((x, i) => <span key={i}>{x} </span>)}</p></section>}
      {traders > 0 && <section className="sec"><div className="sh"><h2>Members who trade its stock</h2><span className="cap" style={{ padding: 0 }}>{traders}</span></div><div className="group">{c.tr.slice(0, lim).map(([bg, n, lo, hi, , tied]: any[]) => { const m = env.byId[bg]; if (!m) return null; return <button key={bg} className="row" data-p={bg} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}><Face m={m} size={40} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{partyLine(m)}{tied ? <> · <b className="dn">its committee oversees this industry</b></> : null}</span></span><span className="val">{n} trade{n > 1 ? 's' : ''}<small> {M(lo)}–{M(hi)}</small></span><Chev /></button>; })}</div>{c.tr.length > lim && <button className="more" onClick={() => setLim(lim + 12)}>Show more</button>}<div className="cap">Trades reported since January 2025, as ranges. &quot;Its committee oversees this industry&quot; means the member sits on a committee with jurisdiction over the company&apos;s industry.</div></section>}
      {c.lobS ? <section className="sec"><div className="sh"><h2>Lobbying</h2>{c.lob ? <button data-lob={c.lob}>Details</button> : null}</div>
        {c.lobIss.length > 0 && <div className="group pad"><HBars rows={c.lobIss.map(([k, v]: any[]) => [issue(k), v])} fmt={(v) => v + ' report' + (v > 1 ? 's' : '')} /></div>}
        {c.lobBills.length > 0 && <div className="group" style={{ marginTop: 10 }}>{c.lobBills.map(([k, n]: any[]) => { const b = H?.bills[k]; const p = k.split('-'); return <button key={k} className="row plain" data-bk={k} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t clamp">{b ? (b[1] || b[0]) : billName(p[1] + p[2])}</span><span className="s">{billName(p[1] + p[2])} · {p[0]}th Congress</span></span><span className="val">{n}<small> reports</small></span><Chev /></button>; })}</div>}</section> : null}
      {c.pacT ? <section className="sec"><div className="sh"><h2>Its PAC</h2>{c.pac ? <button data-pac={c.pac}>Details</button> : null}</div>
        {spT > 0 && <div className="group pad">{[['D', 'Democrats'], ['R', 'Republicans'], ['I', 'Independents']].filter(([k]) => sp[k] > 0).map(([k, l]) => <div className="mbar" key={k}><span className="mn">{l}</span><span className="mt"><span style={{ width: (sp[k] / spT * 100).toFixed(1) + '%', background: ({ D: '#2557a8', R: '#c8323a', I: '#6b6f78' } as any)[k] }} /></span><b>{Math.round(sp[k] / spT * 100)}%</b></div>)}</div>}
        {(c.pacTop || []).length > 0 && <><div className="sh" style={{ marginTop: 14 }}><h3 style={{ margin: 0, fontSize: 16 }}>Biggest recipients, 2025–26</h3></div><div className="group">{c.pacTop.map(([bg, amt]: any[]) => <PacPerson key={bg} bg={bg} right={M(amt)} env={env} H={H} />)}</div></>}</section> : null}
      {c.emp ? <section className="sec"><div className="sh"><h2>Employees&apos; donations</h2></div><div className="group"><div className="row kv"><span className="k">Given to current members</span><span className="v">{M(c.emp[0])}</span></div><div className="row kv"><span className="k">Donations</span><span className="v">{ord(c.emp[1])}</span></div><div className="row kv"><span className="k">Members who received them</span><span className="v">{c.emp[2]}</span></div></div><div className="cap">Gifts over $200 from people who listed this company as their employer, 2025–26, where it was among a member&apos;s top employers. Employees give as individuals, not on the company&apos;s behalf.</div></section> : null}
      {gov ? <section className="sec"><div className="sh"><h2>Federal contracts and grants</h2><span className="cap" style={{ padding: 0 }}>{M(gov.amt)}</span></div>{gov.ag?.length > 0 && <div className="group pad"><HBars rows={gov.ag.map(([n, a]: any[]) => [n, a])} /></div>}<div className="cap">Money the federal government obligated to it from Oct 2024 to Sep 2026, by agency. From USAspending.gov.</div></section> : null}
      {c.rev?.length > 0 && <section className="sec"><div className="sh"><h2>Former government staff lobbying for it</h2><span className="cap" style={{ padding: 0 }}>{c.rev.length}</span></div><div className="group">{c.rev.map(([n, j]: any[], i: number) => <div key={i} className="row plain" style={{ gridTemplateColumns: '1fr', cursor: 'default' }}><span><span className="t">{n}</span><br /><span className="s">{j}</span></span></div>)}</div></section>}
      <div className="note">From lobbying disclosure reports, FEC filings, House and Senate stock trade reports, and USAspending.gov. Companies are matched by name across these records.</div>
    </div></>;
}

const useFullP = (id: string, p: any) => useFull('pacs', id, p);
export function PacPage({ id, env }: { id: string; env: Env }) {
  const { H, G } = useHP();
  const p = H?.pacs?.[id];
  const ready = useFullP(id, p);
  if (!H) return <Loading what="PAC records" onBack={env.onBack} />;
  if (!p) return <NotFound onBack={env.onBack} />;
  if (!ready) return <Loading what="this PAC" onBack={env.onBack} />;
  const sp = p.sp || {}, spT = (Object.values(sp) as number[]).reduce((a, b) => a + b, 0) || 1;
  const parts = [['D', 'Democrats'], ['R', 'Republicans'], ['I', 'Independents']].filter(([k]) => sp[k] > 0);
  const lobId = G ? Object.values(G.clients).find((c: any) => c.n.toLowerCase() === p.n.toLowerCase())?.id : null;
  const lean = (sp.D || 0) / spT >= 0.75 ? 'Gives mostly to Democrats.' : (sp.R || 0) / spT >= 0.75 ? 'Gives mostly to Republicans.' : 'Gives to both parties.';
  return <>
    <PNav title={p.n} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">PAC · {p.cat}</span><h1 style={{ fontSize: p.n.length > 40 ? 24 : 30 }}>{p.n}</h1>{p.fn ? <div className="psub">{p.fn}</div> : null}{p.loc ? <div className="pchips"><span>{p.loc}</span></div> : null}</div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Given to Congress" val={M(p.tot)} sub={p.yrs[0] ? `since ${p.yrs[0]}` : ''} hot={false} /><Glance label="Members funded" val={ord(p.nr)} sub="current & former" hot={false} /><Glance label="This cycle" val={p.curT ? M(p.curT) : '$0'} sub={p.curN ? `to ${p.curN} members` : '2025–26'} hot={false} /></div>
      <section className="pe-card"><div className="pe-h">In plain English</div><p>{p.n} is a {p.cat.toLowerCase().replace(/s$/, '').replace('company pac', 'company PAC').replace('trade group', 'trade group PAC').replace('labor union', 'labor union PAC')} that has given {M(p.tot)} to {ord(p.nr)} people who served in Congress{p.yrs[0] ? ` since ${p.yrs[0]}` : ''}. {lean}{p.curT ? ` In the 2025–26 election cycle it has given ${M(p.curT)} so far.` : ''}</p></section>
      {parts.length > 0 && <div className="sec"><div className="sh"><h2>Which party gets the money</h2></div><div className="group pad"><div className="stack" style={{ height: 14 }}>{parts.map(([k]) => <span key={k} style={{ width: (sp[k] / spT * 100).toFixed(1) + '%', background: PARTYC[k] }} />)}</div><div className="mini-legend" style={{ marginTop: 10 }}>{parts.map(([k, l]) => <span key={k}><i style={{ background: PARTYC[k] }} />{l} {pct(sp[k] / spT)} · {M(sp[k])}</span>)}</div></div><div className="cap">Money given to people who served in Congress, by the party they were in. {p.oth ? `Another ${M(p.oth[0])} went to ${ord(p.oth[1])} candidates who never won a seat.` : ''}</div></div>}
      {p.cur?.length > 0 && <div className="sec"><div className="sh"><h2>2025–26 election cycle</h2><span className="cap" style={{ padding: 0 }}>{ord(p.curN)}</span></div><div className="group">{p.cur.slice(0, 15).map(([bg, v]: any[]) => <PacPerson key={bg} bg={bg} right={M(v)} env={env} H={H} />)}</div></div>}
      {p.top?.length > 0 && <div className="sec"><div className="sh"><h2>Biggest recipients since {p.yrs[0] || 1980}</h2></div><div className="group">{p.top.slice(0, 25).map(([bg, v, a, b]: any[]) => <PacPerson key={bg} bg={bg} right={M(v)} sub={a === b ? `${a}` : `${a}–${b}`} env={env} H={H} />)}</div><div className="cap">Totals across every election cycle on record. Years show when the money was given.</div></div>}
      <div className="sec"><div className="group">{lobId ? <button className="row plain" data-lob={lobId} style={{ gridTemplateColumns: '1fr auto' }}><span>Their lobbying spending</span><Chev /></button> : null}<a className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={`https://www.fec.gov/data/committee/${id}/`} target="_blank" rel="noopener"><span>Every filing on FEC.gov</span><Chev /></a></div></div>
      <div className="note">From Federal Election Commission records of PAC contributions to candidates, 1980–2026. Giving to a campaign is legal and has to be reported.</div>
    </div></>;
}
void billStatus; void bkParse; void MemRow; void PastRow; void Cap; void Sec; void ({} as ReactNode); void ({} as CoRow);
