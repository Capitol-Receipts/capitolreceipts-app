import { ReactNode, useEffect, useState } from 'react';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO, fmtUS, MON, ST } from '../../lib/next-app/format';
import { M, ord } from '../../lib/next-app/elections';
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

/* ---- Career tab (port of hist.js termList/rolesBlock/wealthBlock/ideologyBlock/keyVotes) ---- */
const CROLE: Record<string, string> = { H: 'U.S. Representative', S: 'U.S. Senator', P: 'President', V: 'Vice President' };
const cyrs = (a: number, b?: number) => (b && b !== a ? `${a}–${b > 2026 ? 'now' : b}` : `${a}`);
const congLabel = (c: number) => { const s = 1787 + 2 * c; return `${s}–${String(s + 1).slice(2)}`; };
let kvCache: Promise<any[]> | null = null;
const loadKv = () => kvCache || (kvCache = dbGet<{ key: string; value: any }[]>('app_meta?select=key,value&key=eq.hist_kv').then((r) => r[0]?.value || []));

export function CareerTab({ p }: { p: Mem }) {
  const [kv, setKv] = useState<any[] | null>(null);
  useEffect(() => { let live = true; if (p.kv?.length) loadKv().then((v) => live && setKv(v)).catch(() => {}); return () => { live = false; }; }, [p.id]);
  const T: any[][] = (p.t || []).slice().reverse();
  const off: any[][] = p.off || [];
  const lr: any[][] = [];
  (p.lr || []).forEach((o: any[]) => { const l = lr.at(-1); if (l && l[0] === o[0] && (l[2] || 9999) >= (o[1] || 0) - 1) l[2] = o[2]; else lr.push([...o]); });
  const Row = ({ k, children }: { k: ReactNode; children: ReactNode }) => <div className="row kv" style={{ gridTemplateColumns: 'auto 1fr' }}><span className="k" style={{ minWidth: 86 }}>{k}</span><span className="v">{children}</span></div>;
  const w: any[][] | undefined = p.wl;
  const last = w?.length ? w[w.length - 1] : null;
  const net = (r: any[]) => Math.max(0, (r[1] + r[2]) / 2 - (r[3] + r[4]) / 2);
  const wrows: [string, number][] = (w || []).map((r) => [`'${String(r[0]).slice(2)}`, net(r)]);
  let ide: ReactNode = null;
  if (p.nmp) {
    const [pc, c, ch] = p.nmp, left = Math.round(pc * 100);
    ide = <Sec title="Left–right voting score" cap={<Cap>Based only on how they voted, compared with everyone serving at the same time. Political scientists call this DW-NOMINATE. It doesn&apos;t judge whether a vote was right.</Cap>}>
      <div className="group pad"><div className="lr"><span className="lrb" /><i style={{ left: `${100 - left}%` }} /></div><div className="sparkl"><span>Left</span><span>Right</span></div>
        <p style={{ margin: '10px 0 0', fontSize: 15 }}>{left >= 50 ? <>Voted more to the left than <b>{left}%</b></> : <>Voted more to the right than <b>{100 - left}%</b></>} of the {ch === 'S' ? 'Senate' : 'House'} in {congLabel(c)}.</p></div></Sec>;
  }
  let kvs: ReactNode = null;
  if (p.kv?.length && kv) {
    const rows = (p.kv as any[][]).map(([i, c]) => [kv[i], c] as [any, string]).filter((x) => x[0]).sort((a, b) => b[0].date.localeCompare(a[0].date));
    const word = (v: any, c: string) => /guilty/i.test(v.q) ? (c === 'Y' ? 'Convict' : c === 'N' ? 'Acquit' : 'Missed') : (c === 'Y' ? 'Yes' : c === 'N' ? 'No' : 'Missed');
    const passed = (v: any) => /guilty/i.test(v.q) ? v.yea >= Math.ceil((v.yea + v.nay) * 2 / 3) : !/fail|reject|not agreed/i.test(v.res) && v.yea > v.nay;
    kvs = <Sec title="Landmark votes" aside={<span className="cap" style={{ padding: 0 }}>{rows.length}</span>} cap={<Cap>Final votes on major laws and impeachments since 1990, from Voteview roll calls. Shows only votes they were in office for.</Cap>}>
      <div className="group">{rows.map(([v, c], i) => { const b = v.br || {}; const pb = (k: string) => b[k] ? `${k} ${b[k][0]}–${b[k][1]}` : ''; const g = /guilty/i.test(v.q);
        return <div className="vote" key={i}><div className="vt">{v.label}</div><div className="vm"><span>{v.ch === 'H' ? 'House' : 'Senate'} · {v.year} · {passed(v) ? (g ? 'Convicted' : 'Passed') : (g ? 'Acquitted' : 'Failed')} {v.yea}–{v.nay}<br /><span style={{ fontSize: 12 }}>{[pb('R'), pb('D')].filter(Boolean).join(' · ')}</span></span><span className={`cast ${c === 'Y' ? 'Yes' : c === 'N' ? 'No' : 'Missed'}`}>{word(v, c)}</span></div></div>; })}</div></Sec>;
  }
  return <>
    <div className="group">{T.map((t, i) => <Row key={i} k={cyrs(t[1], t[2])}>{CROLE[t[0]]}{t[3] ? <> · {ST[t[3]] || t[3]}{t[0] === 'H' ? (t[4] ? ` District ${t[4]}` : ' At large') : ''}</> : null}{t[5] ? <><br /><span className="s">{t[5]}</span></> : null}</Row>)}</div>
    {(off.length || lr.length) ? <Sec title="Other roles"><div className="group">
      {off.map((o, i) => <Row key={'o' + i} k={o[1] ? cyrs(+o[1].slice(0, 4), o[2] ? +o[2].slice(0, 4) : 2027) : ''}>{o[0]}</Row>)}
      {lr.map((o, i) => <Row key={'l' + i} k={o[1] ? cyrs(o[1], o[2] || 2027) : ''}>{o[0]}</Row>)}</div></Sec> : null}
    {last ? <Sec title="Personal finances" cap={<Cap>From annual House and Senate financial disclosures. Members report values only in broad ranges, so this is a rough estimate. Their home and government retirement aren&apos;t included.</Cap>}>
      <div className="group pad">
        <div className="bigline"><b>{M(net(last))}</b><span>estimated net worth (middle of the reported ranges), {last[0]} report</span></div>
        <div className="tiles" style={{ margin: '12px -16px 0', borderTop: '1px solid var(--hair)' }}><div><b>{M(last[1])}–{M(last[2])}</b><span>Assets ({last[5]} listed)</span></div><div><b>{last[3] || last[4] ? `${M(last[3])}–${M(last[4])}` : 'None'}</b><span>Debts</span></div></div>
        {wrows.length > 1 && <><div style={{ marginTop: 14 }}><ColChart rows={wrows} fmt={M} showVals={false} every={Math.max(1, Math.ceil(wrows.length / 7))} h={120} /></div><div className="cap" style={{ padding: '6px 0 0' }}>Middle of the estimated range, each year.</div></>}
      </div></Sec> : null}
    {ide}{kvs}<CareerMore p={p} />
  </>;
}

const BTY: Record<string, string> = { hr: 'H.R.', s: 'S.', hjres: 'H.J.Res.', sjres: 'S.J.Res.', hres: 'H.Res.', sres: 'S.Res.', hconres: 'H.Con.Res.', sconres: 'S.Con.Res.' };
function BillRow({ k, sub, right }: { k: string; sub: string; right?: ReactNode }) {
  const [c, ty, n] = k.split('-'); const label = `${BTY[ty] || ty} ${+n}`;
  return <button className="row plain" style={{ gridTemplateColumns: '1fr auto auto', cursor: 'default' }}><span style={{ minWidth: 0 }}><span className="t clamp">{sub || label}</span><span className="s">{label} · {congLabel(+c)}</span></span>{right}</button>;
}
const tradeRow = (t: any[], i: number) => { const [d, ty, tick, asset, lo, hi, own] = t; return <div className="vote" key={i}><div className="vt">{tick ? <><span className="num" style={{ fontSize: 17 }}>{tick}</span> · </> : null}{asset}</div><div className="vm"><span>{fmtISO(d)} · {own || 'Self'} · {rangeTxt(lo, hi)}</span><span className={`cast ${ty === 'Buy' ? 'Yes' : /Sell/.test(ty) ? 'No' : ''}`}>{ty}</span></div></div>; };

function CareerMore({ p }: { p: Mem }) {
  const [lim, setLim] = useState(20);
  const ev = (n: number) => Math.max(1, Math.ceil(n / 6));
  const v: any[][] = p.v || [];
  const b = p.bl, f: any[][] = p.fec || [], th = p.th;
  const links: [string, string][] = [];
  if (!String(p.id).startsWith('X')) links.push(['Official biography (Congress)', `https://bioguide.congress.gov/search/bio/${p.id}`]);
  if (p.w) links.push(['Wikipedia', `https://en.wikipedia.org/wiki/${encodeURIComponent(p.w.replace(/ /g, '_'))}`]);
  if (p.bp) links.push(['Ballotpedia', `https://ballotpedia.org/${encodeURIComponent(p.bp.replace(/ /g, '_'))}`]);
  if (p.gt) links.push(['GovTrack', `https://www.govtrack.us/congress/members/${p.gt}`]);
  if (p.ic) links.push(['Every vote on Voteview', `https://voteview.com/person/${p.ic}`]);
  if (p.os) links.push(['OpenSecrets', `https://www.opensecrets.org/members-of-congress/summary?cid=${p.os}`]);
  if (p.vs) links.push(['Vote Smart', `https://justfacts.votesmart.org/candidate/${p.vs}`]);
  const SOC: Record<string, [string, string]> = { twitter: ['X (Twitter)', 'https://x.com/'], facebook: ['Facebook', 'https://www.facebook.com/'], youtube: ['YouTube', 'https://www.youtube.com/'], instagram: ['Instagram', 'https://www.instagram.com/'] };
  Object.entries(p.soc || {}).forEach(([k, val]) => { if (SOC[k]) links.push([`${SOC[k][0]} · ${val}`, SOC[k][1] + val]); });

  const vrows: [string, number][] = v.map((x) => [congLabel(x[0]).slice(0, 4), x[2] ? x[3] / x[2] : 0]);
  const voted = v.reduce((a, x) => a + x[3], 0);
  const loy: [string, number][] = v.filter((x) => x[4] >= 20).map((x) => [congLabel(x[0]).slice(0, 4), x[5] / x[4]]);
  const brows: [string, number][] = b ? b.pc.map((x: any[]) => [congLabel(x[0]).slice(0, 4), x[1]]) : [];
  const frows: [string, number][] = f.map((x) => [`'${String(x[0]).slice(2)}`, x[1]]);
  const ftot = f.reduce((a, x) => a + x[1], 0), fpac = f.reduce((a, x) => a + x[3], 0), find = f.reduce((a, x) => a + x[2], 0);
  const yrs: any[][] = (th?.yrs || []).map((r: any[]) => r.slice());
  if (p.tradeN) { const by: Record<string, number> = {}; (p.tradeByMonth || []).forEach(([mo, c]: [string, number]) => { by[mo.slice(0, 4)] = (by[mo.slice(0, 4)] || 0) + c; }); Object.entries(by).forEach(([y, c]) => { if (c && !yrs.some((r) => r[0] === +y)) yrs.push([+y, c, 0, 0, 0, 0]); }); yrs.sort((a, c) => a[0] - c[0]); }
  const ttot = yrs.reduce((a, r) => a + r[1], 0);
  const trows: [string, number][] = yrs.map((r) => [`'${String(r[0]).slice(2)}`, r[1]]);
  const all: any[][] = th?.all || [];
  const pc = p.pacc;
  return <>
    {v.length ? <Sec title="Votes over the years">
      <div className="group pad">
        <div className="bigline"><b>{ord(p.elig - voted)}</b><span>votes cast out of {ord(p.elig)} ({pct(p.missRate ?? (voted / (p.elig || 1)), 1)} missed)</span></div>
        <div style={{ marginTop: 12 }}><ColChart rows={vrows} showVals={vrows.length <= 8} fmt={(x) => pct(x, 0)} every={ev(vrows.length)} h={130} flag={(r) => r[1] > 0.2} /></div>
        <div className="cap" style={{ padding: '6px 0 0' }}>Share of roll-call votes missed in each two-year Congress. Orange: more than 1 in 5.</div>
        {loy.length > 1 && <><div style={{ marginTop: 14 }}><ColChart rows={loy} showVals={false} every={ev(v.length)} h={110} /></div><div className="cap" style={{ padding: '6px 0 0' }}>How often they sided with their own party when the two biggest parties split{p.loyal != null ? <>: <b>{pct(p.loyal, 1)}</b> over their career</> : ''}.</div></>}
      </div></Sec> : null}
    {b ? <>
      <Sec title="Bills they wrote" cap={b.areas?.length ? <Cap>Most common topics: {b.areas.map((a: any[]) => a[0]).join(', ')}.</Cap> : undefined}>
        <div className="group">
          <div className="tiles"><div><b>{ord(b.n)}</b><span>Bills introduced{b.pc?.[0] ? ` since ${1787 + 2 * b.pc[0][0]}` : ''}</span></div><div><b>{ord(b.law)}</b><span>Became law ({b.n ? pct(b.law / b.n, 1) : '—'})</span></div></div>
          {brows.length > 1 && <div className="pad" style={{ padding: '0 16px 14px' }}><ColChart rows={brows} showVals={brows.length <= 8} every={ev(brows.length)} h={120} flag={(r) => (b.pc.find((x: any[]) => congLabel(x[0]).slice(0, 4) === r[0]) || [])[2] > 0} /><div className="cap" style={{ padding: '6px 0 0' }}>Bills introduced each Congress. Orange: at least one became law.</div></div>}
        </div></Sec>
      {b.laws?.length ? <Sec title="Their bills that became law" cap={b.law > b.laws.length ? <Cap>Showing the {b.laws.length} most recent of {b.law}.</Cap> : undefined}><div className="group">{b.laws.map((l: any[], i: number) => <BillRow key={i} k={l[4]} sub={l[2]} right={<span className="cast Yes">Law</span>} />)}</div></Sec> : null}
      {b.new?.length ? <Sec title="Newest bills"><div className="group">{b.new.map((l: any[], i: number) => <BillRow key={i} k={l[5]} sub={l[2]} />)}</div></Sec> : null}
      {b.pop?.length ? <Sec title="Bills with the most co-sponsors" cap={<Cap>Bill records go back to 1947.</Cap>}><div className="group">{b.pop.map((l: any[], i: number) => <BillRow key={i} k={l[5]} sub={l[2]} right={<span className="val" style={{ fontSize: 15 }}>{ord(l[3])}<small> co-sponsors</small></span>} />)}</div></Sec> : null}
    </> : null}
    {f.length ? <Sec title="Campaign money, every election" cap={<Cap>From FEC candidate summaries. FEC electronic records start with the 1979–80 cycle.</Cap>}>
      <div className="group pad">
        <div className="bigline"><b>{M(ftot)}</b><span>raised across {f.length} election cycle{f.length > 1 ? 's' : ''} since {f[0][0] - 1}</span></div>
        <div style={{ marginTop: 12 }}><ColChart rows={frows} fmt={M} showVals={frows.length <= 7} every={Math.max(1, Math.ceil(frows.length / 7))} h={140} /></div>
        <div className="mini-legend" style={{ marginTop: 8 }}><span>From individuals {pct(find / (ftot || 1))}</span><span>From PACs {pct(fpac / (ftot || 1))}</span></div>
      </div></Sec> : null}
    {pc ? <Sec title="Biggest PAC donors, whole career" cap={<Cap>{M(pc.tot)} from {ord(pc.n)} PACs and party committees since {Math.min(...pc.top.map((x: any[]) => x[2]))}, from FEC records.</Cap>}>
      <div className="group">{pc.top.map(([n, val, a, bb, org]: any[], i: number) => <div key={i} className="row plain" style={{ cursor: 'default', gridTemplateColumns: 'auto 1fr auto' }}><span className="rank">{i + 1}</span><span style={{ minWidth: 0 }}><span className="t">{n}</span><br /><span className="s">{org ? org + ' · ' : ''}{a === bb ? a : `${a}–${bb}`}</span></span><span className="val" style={{ fontSize: 15 }}>{M(val)}</span></div>)}</div></Sec> : null}
    {(yrs.length || th?.paper) ? <>
      <Sec title="Stock trades over the years" cap={<Cap>From House reports since 2015 and Senate reports since 2012{th?.paper ? `. ${th.paper} older report${th.paper > 1 ? 's were' : ' was'} filed on paper and isn't itemized` : ''}.</Cap>}>
        <div className="group pad">
          <div className="bigline"><b>{ord(ttot)}</b><span>trades reported{yrs.length ? ` from ${yrs[0][0]} to ${yrs[yrs.length - 1][0]}` : ''}</span></div>
          {trows.length ? <div style={{ marginTop: 12 }}><ColChart rows={trows} every={Math.max(1, Math.ceil(trows.length / 7))} h={120} /></div> : null}
          {th?.ticks?.length ? <div className="mini-legend" style={{ marginTop: 10 }}><span>Most traded: {th.ticks.slice(0, 5).map(([t, n]: any[]) => `${t} (${n})`).join(', ')}</span></div> : null}
        </div></Sec>
      {th?.big?.length ? <Sec title="Biggest trades" cap={<Cap>Ranked by the top of each reported value range.</Cap>}><div className="group">{th.big.map(tradeRow)}</div></Sec> : null}
      {all.length ? <Sec title="Every past trade" aside={<span className="cap" style={{ padding: 0 }}>{ord(all.length)}</span>}><div className="group">{all.slice(0, lim).map(tradeRow)}</div>{all.length > lim && <button className="more" onClick={() => setLim(lim + 20)}>Show more trades</button>}</Sec> : null}
    </> : null}
    <Sec title="Go deeper"><div className="group">{links.map(([t, u], i) => <a key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={u} target="_blank" rel="noopener"><span>{t}</span><Chev /></a>)}</div></Sec>
  </>;
}
