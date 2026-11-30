import { ReactNode, useEffect, useState } from 'react';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO, fmtUS, MON } from '../../lib/next-app/format';
import { M } from '../../lib/next-app/elections';
import { Mem, PN, Pool, SPEAKER, billName, lobbiedVotes, median, pct } from '../../lib/next-app/member';

const Chev = () => <svg className="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" /></svg>;
const SC = ['var(--fill)', 'var(--fill2)', 'var(--fill3)', 'var(--fill4)', 'var(--flag)', 'var(--soft)', 'var(--yes)', 'var(--no)'];
const mlabel = (mo: string) => MON[+mo.slice(5) - 1][0];
const rangeTxt = (lo?: number | null, hi?: number | null) => (lo == null ? '—' : hi ? `${M(lo)}–${M(hi)}` : `Over ${M(lo)}`);
const Sec = ({ title, aside, children, cap }: { title: string; aside?: ReactNode; children: ReactNode; cap?: ReactNode }) => <div className="sec"><div className="sh"><h2>{title}</h2>{aside}</div>{children}{cap}</div>;
const Cap = ({ children }: { children: ReactNode }) => <div className="cap">{children}</div>;

export function StackBar({ parts, total }: { parts: [string, number][]; total: number }) {
  const p = parts.filter((x) => x[1] > 0);
  return <>
    <div className="stack">{p.map((x, i) => <span key={i} style={{ width: (x[1] / total * 100).toFixed(2) + '%', background: SC[i % SC.length] }} />)}</div>
    <div className="legend">{p.map((x, i) => <div key={i}><i style={{ background: SC[i % SC.length] }} /><span>{x[0]}</span><b>{M(x[1])}</b><em>{pct(x[1] / total)}</em></div>)}</div>
  </>;
}
export function HBars({ rows, fmt = M, sub }: { rows: any[][]; fmt?: (v: number) => string; sub?: (r: any[]) => string }) {
  const mx = Math.max(...rows.map((r) => r[1])) || 1;
  return <>{rows.map((r, i) => <div className="hbar" key={i}><span>{r[0]}{sub && sub(r) ? <><br /><span className="s">{sub(r)}</span></> : null}</span><b className="num" style={{ fontSize: 17 }}>{fmt(r[1])}</b><div className="tr"><span style={{ width: (r[1] / mx * 100).toFixed(1) + '%' }} /></div></div>)}</>;
}
export function ColChart({ rows, h = 150, fmt = (v: number) => String(v), ref, showVals = true, every = 1, flag }: { rows: [string, number][]; h?: number; fmt?: (v: number) => string; ref?: { v: number; label: string }; showVals?: boolean; every?: number; flag?: (r: [string, number]) => boolean }) {
  const W = 320, pt = 20, pb = 22, n = rows.length;
  const max = (Math.max(...rows.map((r) => r[1]), ref ? ref.v : 0) || 1) * 1.1;
  const cw = W / n, bw = Math.min(34, cw * 0.66), y = (v: number) => pt + (1 - v / max) * (h - pt - pb);
  let reft: ReactNode = null, refl: ReactNode = null;
  if (ref) {
    const yy = y(ref.v), k = Math.max(1, Math.ceil(n * 0.35));
    const lo = Math.max(0, ...rows.slice(0, k).map((r) => r[1])), hi = Math.max(0, ...rows.slice(-k).map((r) => r[1]));
    const right = hi <= lo, peak = right ? hi : lo, above = y(peak) > yy - 16, ty = above ? yy - 5 : Math.min(h - pb - 4, yy + 13);
    refl = <line className="ref" x1={0} x2={W} y1={yy.toFixed(1)} y2={yy.toFixed(1)} />;
    reft = <text className="reft" x={right ? W : 0} y={ty.toFixed(1)} textAnchor={right ? 'end' : 'start'} style={{ paintOrder: 'stroke', stroke: 'var(--surface,#fff)', strokeWidth: '4px', strokeLinejoin: 'round' }}>{ref.label}</text>;
  }
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${h}`} role="img"><line className="g" x1={0} x2={W} y1={h - pb} y2={h - pb} />
      {rows.map((r, i) => { const x = i * cw + (cw - bw) / 2, v = r[1]; return (
        <g key={i}>
          {v > 0 && <rect className={flag && flag(r) ? 'bf' : 'b'} x={x.toFixed(1)} y={y(v).toFixed(1)} width={bw.toFixed(1)} height={(h - pb - y(v)).toFixed(1)} rx={2} />}
          {showVals && v > 0 && <text className="tv" x={(x + bw / 2).toFixed(1)} y={(y(v) - 5).toFixed(1)} textAnchor="middle">{fmt(v)}</text>}
          {i % every === 0 && <text className="tl" x={(x + bw / 2).toFixed(1)} y={h - 6} textAnchor="middle">{r[0]}</text>}
        </g>); })}
      {refl}{reft}
    </svg>
  );
}

export function MoneyTab({ m, gl }: { m: Mem; gl: (t: string) => ReactNode }) {
  const f = m.money;
  if (!f) return <div className="sec"><div className="group"><div className="empty">No 2025–26 campaign reports on file with the FEC.</div></div></div>;
  const big = Math.max(0, f.indiv - (f.small || 0));
  const parts: [string, number][] = f.small != null ? [['Small donors (under $200)', f.small], ['Larger individual gifts', big]] : [['Individual donors', f.indiv]];
  parts.push(['PACs and other groups', f.pac], ['Political party', f.party], ['Their own money', f.self], ['Transfers from other campaigns', f.xfer], ['Other (interest, refunds, loans)', f.other]);
  const hist: [string, number][] = (m.raisedHist || []).map(([y, v]: number[]) => [`${y - 1}–${String(y).slice(2)}`, v]);
  const ind: any[][] = (m.industries || []).filter((r: any[]) => !/^(Other or not listed|Not employed)$/.test(r[0])).slice(0, 10).map((r: any[]) => [r[0], r[1] + r[2], r[1], r[2]]);
  const o = (m.industries || []).find((r: any[]) => r[0] === 'Other or not listed'), ne = (m.industries || []).find((r: any[]) => r[0] === 'Not employed');
  return <>
    <Sec title="2025–26 campaign"><div className="group">
      <div style={{ padding: '14px 16px' }}><div className="bigline"><b>{M(f.rec)}</b><span>raised through {fmtUS(f.thru)}</span></div></div>
      <div className="tiles"><div><b>{M(f.spent)}</b><span>Spent</span></div><div><b>{M(f.coh)}</b><span>Cash on hand</span></div><div><b>{M(f.debt)}</b><span>Debts owed</span></div><div><b>{(m.donations || 0).toLocaleString()}</b><span>Itemized gifts ($200+)</span></div></div></div></Sec>
    <Sec title="Where the money came from" cap={<Cap>Small-donor money is total individual giving minus gifts over $200, which must be listed by name.</Cap>}><div className="group pad"><StackBar parts={parts} total={f.rec || 1} /></div></Sec>
    {m.industries?.length > 0 && <Sec title="Money by industry" cap={<Cap>Grouped by each donor&apos;s employer and job, and each PAC&apos;s sponsor, using the same rules for everyone. {o ? `${M(o[1] + o[2])} couldn't be grouped. ` : ''}{ne ? `${M(ne[1])} came from donors who listed no employer.` : ''}</Cap>}>
      <div className="group pad"><HBars rows={ind} sub={(r) => [r[2] ? `${M(r[2])} from people` : '', r[3] ? `${M(r[3])} from PACs` : ''].filter(Boolean).join(' · ')} /></div></Sec>}
    {m.employers?.length > 0 && <Sec title="Where donors work" cap={<Cap>Gifts over $200 from people who list this employer. Companies can&apos;t give directly.</Cap>}><div className="group pad"><HBars rows={m.employers.slice(0, 8)} sub={(r) => `${r[2]} gift${r[2] > 1 ? 's' : ''}`} /></div></Sec>}
    {m.pacs?.length > 0 && <>
      <Sec title="Top PAC donors"><div className="group">{m.pacs.slice(0, 8).map(([n, v, c]: any[], i: number) => <div className="row plain" style={{ cursor: 'default' }} key={i}><span className="rank">{i + 1}</span><span style={{ minWidth: 0 }}><span className="t">{n}</span><br /><span className="s">{c}</span></span><span className="val">{M(v)}</span></div>)}</div></Sec>
      <Sec title="PAC money by type"><div className="group pad"><HBars rows={m.pacCats || []} /></div></Sec></>}
    {m.outside && <Sec title="Outside spending" cap={<Cap>Independent spending by PACs, reported to the FEC. Campaigns can&apos;t coordinate with it.</Cap>}><div className="group"><div className="tiles"><div><b>{M(m.outside[0])}</b><span>Spent to help them</span></div><div><b>{M(m.outside[1])}</b><span>Spent against them</span></div></div></div></Sec>}
    {hist.length > 1 && <Sec title="Raised each election cycle" cap={<Cap>2025–26 is still in progress.</Cap>}><div className="group pad"><ColChart rows={hist} fmt={M} /></div></Sec>}
    {m.fecId && <div className="sec"><div className="group"><a className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={`https://www.fec.gov/data/candidate/${m.fecId}/`} target="_blank" rel="noopener"><span>See every filing on FEC.gov</span><Chev /></a></div></div>}
  </>;
}

export function StocksTab({ m }: { m: Mem }) {
  const [lim, setLim] = useState(15);
  const st = m.tradeStats, link = m.chamber === 'Senate' ? 'https://efdsearch.senate.gov/search/' : 'https://disclosures-clerk.house.gov/FinancialDisclosure';
  if (!m.ptr) return <div className="sec"><div className="group pad"><div style={{ fontWeight: 600 }}>No stock trade reports since January 2025</div><p className="s" style={{ margin: '6px 0 0' }}>Members must report trades over $1,000 within 45 days. {m.last} hasn&apos;t filed any trade reports in this period.</p></div></div>;
  const rows: [string, number][] = (m.tradeByMonth || []).map(([mo, c]: [string, number]) => [mlabel(mo), c]);
  const trades: any[][] = m.trades || [];
  return <>
    <Sec title="Stock trades" cap={m.ptrPaper ? <Cap>{m.ptrPaper} report{m.ptrPaper > 1 ? 's were' : ' was'} filed on paper and isn&apos;t itemized here yet.</Cap> : null}><div className="group">
      <div style={{ padding: '14px 16px' }}><div className="bigline"><b>{m.tradeN}</b><span>trades in {m.ptr} report{m.ptr > 1 ? 's' : ''} since Jan 2025</span></div></div>
      {st && <div className="tiles"><div><b>{st.buys}</b><span>Buys</span></div><div><b>{st.sells}</b><span>Sells</span></div><div><b>{M(st.lo)}–{M(st.hi)}</b><span>Total value (range)</span></div><div><b>{st.big}</b><span>Trades over $100K</span></div><div><b>{m.commTrades}</b><span>Tied to their committees</span></div><div><b>{(st.sectors || []).length ? st.sectors[0][0] : '—'}</b><span>Most-traded industry</span></div></div>}
    </div></Sec>
    {rows.some((r) => r[1]) && <Sec title="Trades by month"><div className="group pad"><ColChart rows={rows} every={3} h={120} /></div></Sec>}
    {Object.keys(m.oversees || {}).length > 0 && <Sec title="What their committees oversee" cap={<Cap>Trades in these industries are flagged below. Industry comes from each company&apos;s SEC filings.</Cap>}><div className="group" data-ch={m.chamber[0]}>{Object.entries(m.oversees as Record<string, string[]>).map(([sec, cs]) => <div className="row kv" key={sec}><span className="k">{sec}</span><span className="v cm">{[...new Set(cs)].map((c) => c.replace(/^the /, '')).join(', ')}</span></div>)}</div></Sec>}
    {st?.ticks?.length > 0 && <Sec title="Most traded"><div className="group pad"><HBars rows={st.ticks} fmt={(v) => v + ' trades'} /></div></Sec>}
    {trades.length > 0 && <Sec title="Every trade" aside={<span className="cap" style={{ padding: 0 }}>{trades.length < m.tradeN ? `latest ${trades.length}` : ''}</span>}>
      <div className="group">{trades.slice(0, lim).map((t, i) => <div className="vote" key={i}>
        <div className="vt">{t[2] ? <><span className="num tklink" style={{ fontSize: 17 }} role="button">{t[2]}</span> · </> : null}{t[3]}</div>
        {t[7] && <div><span className="tag off">Their committee oversees {String(t[7]).toLowerCase()}</span></div>}
        <div className="vm"><span>{fmtISO(t[0])} · {t[6]} · {rangeTxt(t[4], t[5])}</span><span className={'cast ' + (t[1] === 'Buy' ? 'Yes' : t[1].startsWith('Sell') ? 'No' : 'Present')}>{t[1]}</span></div></div>)}</div>
      {trades.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more trades</button>}<Cap>Amounts are reported as ranges. &quot;Spouse&quot; and &quot;Joint&quot; trades are by family members.</Cap></Sec>}
    <Sec title="Original reports"><div className="group">{(m.ptrFiles || []).slice(0, 8).map((f: any[], i: number) => <a className="row plain" key={i} style={{ gridTemplateColumns: '1fr auto auto' }} href={f[1]} target="_blank" rel="noopener"><span>Filed {fmtISO(f[0])}</span><span className="s">{f[3] ? 'Paper' : f[2] + ' trades'}</span><Chev /></a>)}
      <a className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={link} target="_blank" rel="noopener"><span>Search all {m.chamber === 'Senate' ? 'Senate' : 'House'} disclosures</span><Chev /></a></div></Sec>
  </>;
}

export function VotesTab({ m, POOL }: { m: Mem; POOL: Record<string, Pool> }) {
  const [lv, setLv] = useState<{ n: number; b: string; c: string; r: any }[]>([]);
  const [rcs, setRcs] = useState<Record<string, any> | null>(null);
  useEffect(() => {
    const ids = (m.recent || []).map((r: any[]) => r[0]);
    if (ids.length) dbGet<{ id: string; data: any }[]>(`roll_calls?select=id,data&id=in.(${ids.join(',')})`).then((r) => setRcs(Object.fromEntries(r.map((x) => [x.id, x.data])))).catch(() => setRcs({}));
    else setRcs({});
    lobbiedVotes(m).then(setLv).catch(() => {});
  }, [m.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m.elig) return <div className="sec"><div className="group"><div className="empty">No recorded votes yet.</div></div></div>;
  const typ = 1 - median(POOL[m.chamber].present);
  const mon: [string, number][] = (m.missedM || []).map(([mo, miss, el]: any[]) => [mlabel(mo), el ? miss / el : 0]);
  const word: Record<string, string> = { Y: 'Yes', N: 'No', M: 'Missed' };
  const recent = [...(m.recent || [])].sort((a: any[], b: any[]) => (a[2] === false ? 0 : 1) - (b[2] === false ? 0 : 1));
  return <>
    <Sec title="Attendance" cap={m.id === SPEAKER ? <Cap>The Speaker rarely votes by tradition.</Cap> : null}><div className="group pad">
      <div className="bigline"><b>{m.elig - m.voted}</b><span>votes missed out of {m.elig}</span></div>
      <div style={{ marginTop: 12 }}><ColChart rows={mon} showVals={false} every={3} h={130} ref={{ v: typ, label: 'Typical: ' + pct(typ, 1) }} flag={(r) => r[1] > 0.2} /></div>
      <div className="cap" style={{ padding: '6px 0 0' }}>Share of votes missed each month, Jan 2025 – Sep 2026. Orange: missed more than 1 in 5.</div></div></Sec>
    {lv.length > 0 && <Sec title="Most-lobbied bills they voted on" cap={<Cap>Tap a bill to see who lobbied on it. Final passage votes only.</Cap>}><div className="group">{lv.map((x) => (
      <button className="vote" key={x.b} style={{ all: 'unset', boxSizing: 'border-box', display: 'grid', gap: 4, padding: '12px 16px', cursor: 'pointer', width: '100%', position: 'relative' }}>
        <div className="vt">{x.r.s || x.r.q}</div><div className="vm"><span>{billName(x.b)} · {x.n} groups lobbied · {fmtISO(x.r.d)}</span><span className={'cast ' + word[x.c]}>{word[x.c]}</span></div></button>))}</div></Sec>}
    <Sec title="Recent votes" cap={<Cap>Their last 10 roll-call votes. Votes against their own party come first, then newest first.</Cap>}><div className="group">{rcs && recent.map(([rid, cast, withP]: any[]) => { const r = rcs[rid]; if (!r) return null; return (
      <div className="vote" key={rid}><div className="vt">{r.s || r.q}</div><div className="vm"><span>{r.b ? <>{billName(r.b)}{' · '}</> : null}{fmtISO(r.d)} · {r.res} {r.y}–{r.n}{r.lob ? ` · ${r.lob} groups lobbied` : ''}</span>
        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>{withP === false && <span className="tag off">Broke with party</span>}<span className={'cast ' + cast}>{cast}</span></span></div></div>); })}</div></Sec>
    <Sec title="Party loyalty"><div className="group pad"><div className="bigline"><b>{pct(m.unity, 1)}</b><span>sided with {PN[m.caucus]}s on {m.unityN} votes where the parties split</span></div></div></Sec>
  </>;
}

export function InfluenceTab({ m }: { m: Mem }) {
  const [lim, setLim] = useState(12);
  const [lv, setLv] = useState<{ n: number; b: string; c: string; r: any }[]>([]);
  useEffect(() => { lobbiedVotes(m).then((x) => setLv(x.slice(0, 3))).catch(() => {}); }, [m.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const rev: any[][] = m.revolving || [];
  const word: Record<string, string> = { Y: 'Yes', N: 'No', M: 'Missed' };
  return <>
    {m.chamber === 'House'
      ? <Sec title="House Ethics Committee" aside={<span className="cap" style={{ padding: 0 }}>{m.ethN}</span>} cap={<Cap>In the committee&apos;s own words. A review is not a finding of wrongdoing.</Cap>}>
        <div className="group">{m.ethN ? m.ethics.map(([d, st, txt]: any[], i: number) => (
          <div className="item" key={i}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}><span className="kind" style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--soft)' }}>{fmtISO(d)}</span><span className="tag off">{st}</span></div><p>{txt}</p><button className="link" style={{ fontSize: 14, textDecoration: 'underline' }}>Full statement and documents</button></div>
        )) : <div className="empty">No public Ethics Committee statements about this member since January 2025.</div>}</div></Sec>
      : <Sec title="Senate Ethics Committee"><div className="group"><div className="empty">The Senate Ethics Committee rarely publishes actions about individual senators. None are on record for this senator since January 2025.</div></div></Sec>}
    <Sec title="Former staff now lobbying" aside={<span className="cap" style={{ padding: 0 }}>{rev.length}</span>} cap={<Cap>Lobbyists must list government jobs they held in the past 20 years. This is legal, and common. We match the member&apos;s full name in that job description.</Cap>}>
      <div className="group">{rev.length ? rev.slice(0, lim).map(([n, pos, firm, cl]: any[], i: number) => (
        <div className="item" key={i}><h3>{n}</h3><p className="s" style={{ color: 'var(--soft)', fontSize: 13 }}>Past job: {pos}</p>
          <p>Lobbies for {cl.join(', ')}{firm && !cl.some((c: string) => c.toUpperCase() === firm.toUpperCase()) ? <> <span className="s" style={{ color: 'var(--soft)' }}>(via {String(firm).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())})</span></> : null}</p></div>
      )) : <div className="empty">No current lobbyists list a job in this member’s office.</div>}</div>
      {rev.length > lim && <button className="more" onClick={() => setLim(rev.length)}>Show all {rev.length}</button>}
    </Sec>
    {lv.length > 0 && <div className="sec"><div className="sh"><h2>Heavily lobbied votes</h2><button>See more</button></div><div className="group">{lv.map((x) => (
      <button className="row plain" key={x.b} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{x.r.s || billName(x.b)}</span><br /><span className="s">{billName(x.b)} · {x.n} groups lobbied</span></span><span className={'cast ' + word[x.c]}>{word[x.c]}</span><Chev /></button>))}</div></div>}
  </>;
}
