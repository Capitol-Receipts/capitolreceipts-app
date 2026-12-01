import { Fragment, ReactNode, useEffect, useMemo, useState } from 'react';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO, fmtUS } from '../../lib/next-app/format';
import { GLOSS } from '../../lib/next-app/gloss';
import { M, ord, Race } from '../../lib/next-app/elections';
import { Mem, PARTYNAME, prepCareer, Pool, SPEAKER, PN, derive, lobbiedVotes, lobbyPeriods, median, pct, plainMember, share, standouts, topIndustry } from '../../lib/next-app/member';
import { CareerTab, InfluenceTab, MoneyTab, MoreTab, StocksTab, VotesTab } from './MemberTabs';
import { store } from '../../lib/next-app/store';

const svg = (d: ReactNode, sw = 2.2, extra: Record<string, string> = {}) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" {...extra}>{d}</svg>;
export const CAT: Record<string, { name: string; icon: ReactNode }> = {
  money: { name: 'Money', icon: svg(<path d="M12 3v18M16.5 7.5c-.6-1.4-2.2-2.3-4.3-2.3-2.6 0-4.4 1.3-4.4 3.2 0 4.6 9 2.4 9 7 0 2-1.9 3.4-4.6 3.4-2.3 0-4-1-4.6-2.6" />) },
  stocks: { name: 'Stocks', icon: svg(<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>) },
  votes: { name: 'Votes', icon: svg(<><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M9 10V5h6v5M9 14h6" /></>) },
  influence: { name: 'Lobbying', icon: svg(<><circle cx="8" cy="8" r="3" /><circle cx="17" cy="15" r="3" /><path d="M10.5 10l4 3M3 20c.6-3 2.6-5 5-5M20.5 4l-4 4" /></>) },
  confirm: { name: 'Appointees', icon: svg(<path d="M4 12l5 5L20 6" />) },
  ethics: { name: 'Ethics', icon: svg(<path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7h6zM18 7l-3 7h6z" />) },
};
export const svgIcon = svg;
const Chev = () => <svg className="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" /></svg>;

/** First use of each glossary term in a screen becomes a tappable term, like the current app (friendly.js glossify). */
function makeGloss() {
  const used = new Set<string>();
  return (t: string): ReactNode => {
    if (t.length < 4) return t;
    let best: { i: number; len: number; k: string } | null = null;
    for (const g of GLOSS) {
      if (used.has(g[0])) continue;
      const m = g[1].exec(t);
      if (m && (!best || m.index < best.i)) best = { i: m.index, len: m[0].length, k: g[0] };
    }
    if (!best) return t;
    used.add(best.k);
    return <span>{t.slice(0, best.i)}<span className="gterm" role="button" tabIndex={0} data-gl={best.k}>{t.substr(best.i, best.len)}</span>{t.slice(best.i + best.len)}</span>;
  };
}

export function Glance({ label, val, sub, hot }: { label: string; val: string; sub: string; hot: boolean }) {
  return <div className={'gl ' + (hot ? 'hot' : '')}><span className="gk">{label}</span><b>{val}</b><span className="gs">{sub}</span></div>;
}

export function Topic({ cat, title, summary, children, asof, topic }: { cat: string; title: string; summary: ReactNode; children?: ReactNode; asof?: string; topic: string }) {
  return (
    <button className={'topic c-' + cat} data-topic={topic}>
      <div className="th"><span className="ti">{CAT[cat].icon}</span><span className="tt">{title}</span><span className="tm">Details <Chev /></span></div>
      <p className="tsum">{summary}</p>{children}{asof && <span className="asof3">{asof}</span>}
    </button>
  );
}

export function Face({ m, size, ring = true }: { m: Mem; size: number; ring?: boolean }) {
  return <img className={'face ' + (ring ? 'ring-' + m.party : '')} style={{ width: size, height: size }} src={`/face/${m.id}.webp?v=1`} loading="lazy" decoding="async" alt="" />;
}

type Props = { m0: Mem; list: Mem[]; POOL: Record<string, Pool>; asOf: Record<string, string> | null; races: Race[] | null; onBack: () => void };

export default function Member({ m0, list, POOL, asOf, races, onBack }: Props) {
  const [full, setFull] = useState<Mem | null>(null);
  const [tab, setTab] = useState('overview');
  const [career, setCareer] = useState<Mem | null>(null);
  const [lv, setLv] = useState<{ n: number }[] | null>(null);
  const [periods, setPeriods] = useState('');
  const [following, setFollowing] = useState<string[]>(() => store.get('following', [] as string[]));
  useEffect(() => {
    let live = true;
    setFull(null); setLv(null); setCareer(null);
    dbGet<{ light: Mem; detail: Mem }[]>(`careers?select=light,detail&id=eq.${m0.id}`).then((r) => live && r[0] && setCareer(prepCareer(r[0].light, r[0].detail))).catch(() => {});
    dbGet<{ data: Mem }[]>(`members?select=data&id=eq.${m0.id}`).then((r) => live && r[0] && setFull(r[0].data)).catch(() => {});
    return () => { live = false; };
  }, [m0.id]);
  const m = useMemo(() => derive({ ...m0, ...(full || {}) }), [m0, full]);
  useEffect(() => {
    if (!full) return;
    let live = true;
    lobbiedVotes(m).then((r) => live && setLv(r)).catch(() => live && setLv([]));
    lobbyPeriods().then((p) => live && setPeriods(p)).catch(() => {});
    return () => { live = false; };
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps

  const P = POOL[m.chamber], f = m.money;
  const gloss = makeGloss();
  const on = following.includes(m.id);
  const typMiss = 1 - median(P.present);
  const so = standouts(m, list, POOL);
  const glanceVals = [m.missed == null ? '—' : pct(m.missed, 1), `Typical ${pct(typMiss, 1)}`, f ? M(f.rec) : '—', f ? `${pct(m.smallShare)} small donors` : 'No reports', ord(m.tradeN), m.commTrades ? `${m.commTrades} tied to committees` : 'since Jan 2025'].flatMap((s) => String(s).split(/\s+/)).filter(Boolean);
  const lines = so.filter((s) => { const big = String(s.big).trim(); return big && !glanceVals.includes(big); });
  const race = races && (m.chamber === 'Senate'
    ? races.find((r) => r.o === 'S' && r.st === m.state && r.c.some((c) => c.bg === m.id))
    : races.find((r) => r.o === 'H' && r.c.some((c) => c.bg === m.id)) || races.find((r) => r.o === 'H' && ((r as any).inc || []).some((i: any) => i.bg === m.id)));
  const past = m.next && new Date(m.next + ' 23:59') < new Date();
  const chip = (m.chamber === 'House' ? (past ? 'Ran for reelection' : 'Up for reelection') : (past ? 'Last election' : 'Next election')) + ' ' + m.next;
  const where = m.chamber === 'Senate' ? m.stateName : m.state + (m.district ? '-' + m.district : '');
  const psub = `${m.partyName} · ${m.chamber === 'Senate' ? 'Senator' : m.delegate ? 'Delegate' : 'Rep.'} · ${where}`;

  const big = f ? Math.max(0, f.indiv - (f.small || 0)) : 0;
  const mparts: [string, number, string][] = f ? ([['Small donors', f.small || 0, 'var(--c-money)'], ['Big donors', big, 'color-mix(in srgb,var(--c-money) 55%,var(--surface))'], ['PACs', f.pac, 'var(--ink)'], ['Other', Math.max(0, f.rec - (f.small || 0) - big - f.pac), 'var(--fill3)']] as [string, number, string][]).filter((p) => p[1] > 0) : [];
  const ind = topIndustry(m);
  const months: number[] = (m.tradeByMonth || []).map((r: any[]) => r[1]), mx = Math.max(1, ...months);
  const rev: any[] = m.revolving || [];
  const lobTop = lv && lv[0] ? lv[0].n : 0;
  const a = asOf || {};
  const votesThru = a.votes ? fmtISO(a.votes) : null, fec = a.fec ? fmtUS(a.fec) : null, ptr = a.ptr ? fmtISO(a.ptr) : null;
  const toggleFollow = () => { const n = on ? following.filter((x) => x !== m.id) : [...following, m.id]; setFollowing(n); store.set('following', n); };

  return (
    <div id="app" role="main" tabIndex={-1}>
      <header className="pnav" id="nav"><div className="in">
        <button onClick={onBack} aria-label="Back">{svg(<path d="M15 4l-8 8 8 8" />, 2.4)}</button>
        <span className="mid">{m.name}</span>
        <span className="pright">
          <button aria-label="Share">{svg(<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" />, 2)}</button>
          <button aria-label="Menu">{svg(<path d="M4 7h16M4 12h16M4 17h16" />, 2.3)}</button>
        </span>
      </div></header>
      <section className={`phero p-${m.party} ${m.chamber === 'Senate' ? 'bg-dusk' : 'bg-house'}`}><div className="in">
        <Face m={m} size={92} ring={false} />
        <h1>{m.first} {m.last}</h1>
        <div className="psub">{psub} · <button className="plink">All {PARTYNAME[m.party].toLowerCase()} ›</button></div>
        <div className="pchips">
          {race ? <span role="button" className="chiplink">{chip} ›</span> : <span>{chip}</span>}
          <span>In Congress since {m.since}</span>
        </div>
        <button className={'follow ' + (on ? 'on' : '')} onClick={toggleFollow}>{on ? 'Following' : 'Follow'}</button>
      </div></section>
      <div className="wrap" data-mtab={tab}>
        <div className="glance">
          <Glance label="Votes missed" val={m.missed == null ? '—' : pct(m.missed, 1)} sub={`Typical ${pct(typMiss, 1)}`} hot={m.missed != null && share(P.present.map((x) => 1 - x), m.missed) >= 0.9} />
          <Glance label="Raised for 2026" val={f ? M(f.rec) : '—'} sub={f ? `${pct(m.smallShare)} small donors` : 'No reports'} hot={false} />
          <Glance label="Stock trades" val={ord(m.tradeN)} sub={m.commTrades ? `${m.commTrades} tied to committees` : 'since Jan 2025'} hot={m.commTrades >= 3} />
        </div>
        {votesThru && <div className="gl-asof">Votes through {votesThru} · money through {fec || '—'} · trades checked {ptr || '—'}</div>}
        <nav className="mtabs" role="tablist" aria-label="Sections">
          {([['overview', 'Overview'], ...(f ? [['money', 'Money']] : []), ['stocks', 'Stocks'], ...(m.elig ? [['votes', 'Votes']] : []), ['influence', 'Lobbying'], ...(career ? [['career', 'Career']] : []), ['more', 'More']] as string[][]).map(([k, l]) => <button key={k} role="tab" aria-selected={k === tab} onClick={() => { setTab(k); window.scrollTo(0, 0); }}>{l}</button>)}
        </nav>
        {tab === 'money' && <div id="ptbody"><MoneyTab m={m} gl={gloss} /></div>}
        {tab === 'stocks' && <div id="ptbody"><StocksTab m={m} /></div>}
        {tab === 'votes' && <div id="ptbody"><VotesTab m={m} POOL={POOL} /></div>}
        {tab === 'influence' && <div id="ptbody"><InfluenceTab m={m} /></div>}
        {tab === 'career' && career && <div id="ptbody"><CareerTab p={career} /></div>}
        {tab === 'more' && <><div id="ptbody" /><MoreTab m={m} career={career} /></>}
        {tab === 'overview' && <>
        <section className="pe-card"><div className="pe-h">The short version</div>
          <p>{gloss(plainMember(m, POOL, career))}</p>
          {lines.length > 0 && <ul className="pstand">{lines.map((s, i) => <li key={i}><b>{String(s.big)}</b> <span>{gloss(s.text)}</span></li>)}</ul>}
          <button className="link pcmp">How they compare with everyone else ›</button>
        </section>
        <section className="sec"><div className="topics">
          {f && <Topic cat="money" title="Who funds them" topic="money" asof={fec ? `Campaign reports through ${fec}` : undefined}
            summary={<>Raised <b>{M(f.rec)}</b>{ind ? <>. Biggest industry: <b>{ind[0].toLowerCase()}</b></> : null}.</>}>
            <div className="stack">{mparts.map((p, i) => <span key={i} style={{ width: (p[1] / f.rec * 100).toFixed(1) + '%', background: p[2] }} />)}</div>
            <div className="mini-legend">{mparts.map((p, i) => <span key={i}><i style={{ background: p[2] }} />{p[0]} {pct(p[1] / f.rec)}</span>)}</div>
          </Topic>}
          <Topic cat="stocks" title="Stock trades" topic="stocks" asof={ptr ? `Trade reports checked ${ptr}` : undefined}
            summary={m.tradeN
              ? <><b>{ord(m.tradeN)}</b> trades since January 2025{m.tradeStats ? `: ${ord(m.tradeStats.buys)} buys, ${ord(m.tradeStats.sells)} sells` : ''}.{m.commTrades ? <> <b className="hl">{m.commTrades}</b> were in industries {m.her || 'their'} committees oversee.</> : null}</>
              : <>No stock trades reported since January 2025.{m.ptrPaper ? ' Some reports were filed on paper.' : ''}</>}>
            {m.tradeN ? <><div className="spark">{months.map((v, i) => <span key={i} style={{ height: Math.max(2, v / mx * 100) + '%' }} />)}</div><div className="sparkl"><span>Jan 2025</span><span>Sep 2026</span></div></> : null}
          </Topic>
          {m.elig ? <Topic cat="votes" title="Voting record" topic="votes" asof={votesThru ? `Votes through ${votesThru}` : undefined}
            summary={m.id === SPEAKER ? 'The Speaker rarely votes by tradition.' : <>Showed up for <b>{pct(m.present, m.present >= 0.99 ? 1 : 0)}</b> of votes. Sided with {PN[m.caucus]}s on <b>{pct(m.unity, 0)}</b> of party-line votes.</>}>
            <div className="meter"><span className="mf" style={{ width: (m.present * 100).toFixed(1) + '%' }} /><span className="mt" style={{ left: (1 - typMiss) * 100 + '%' }} /></div>
            <div className="sparkl"><span>Attendance</span><span>Line = typical member</span></div>
          </Topic> : null}
          {m.elig ? <button className="row plain allvotes" data-mvotes={m.id} style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">Every vote they cast this Congress</span></span><Chev /></button> : null}
          <Topic cat="influence" title="Lobbying & ethics" topic="influence" asof={periods ? `Lobbying reports ${periods}` : undefined}
            summary={<>{rev.length ? <><b>{rev.length}</b> former staffer{rev.length > 1 ? 's are' : ' is'} now a lobbyist.</> : 'No former staff registered as lobbyists.'}{m.ethN ? <> <b className="hl">{m.ethN}</b> Ethics Committee statement{m.ethN > 1 ? 's' : ''}.</> : null}{lobTop ? <> Voted on bills lobbied by up to <b>{ord(lobTop)}</b> groups.</> : null}</>}>
            {rev.length ? <div className="names">{rev.slice(0, 3).map((r, i) => <span key={i}>{r[0]} <em>→ {r[3][0] || r[2] || ''}</em></span>)}</div> : null}
          </Topic>
        </div></section>
        {career ? <CareerSection p={career} /> : <section className="sec"><div className="calm">Loading their full career history…</div></section>}
        </>}
        {(tab === 'overview' || tab === 'more') && <section className="sec"><div className="group">
          <button className="row plain" data-state={m.state} style={{ gridTemplateColumns: '1fr auto' }}><span>{m.stateName}&apos;s whole delegation</span><Chev /></button>
          {m.chamber === 'House' && !m.delegate && <button className="row plain" data-dist={`${m.state}-${+m.district! || 0}`} style={{ gridTemplateColumns: '1fr auto' }}><span>Everyone who has held {m.state}-{+m.district || 'AL'}</span><Chev /></button>}
        </div></section>}
        <div className="note"><span>{gloss('From public records: FEC, House and Senate disclosures, roll-call votes and lobbying reports. ')}</span><button className="link">How we measure</button> <button className="link inl">Report a mistake</button></div>
      </div>
    </div>
  );
}

const ROLE: Record<string, string> = { H: 'U.S. Representative', S: 'U.S. Senator', P: 'President', V: 'Vice President' };
const PCODE = (p?: string) => (/^Democrat/.test(p || '') ? 'D' : /^Republican/.test(p || '') ? 'R' : /^Independent/.test(p || '') ? 'I' : 'N');

function Timeline({ p }: { p: Mem }) {
  const T: any[][] = p.t || [];
  if (!T.length) return null;
  const lanes = ['P', 'V', 'S', 'H'].filter((k) => T.some((t) => t[0] === k));
  const y0 = Math.min(...T.map((t) => t[1])), y1 = Math.max(...T.map((t) => Math.min(t[2] || 2027, 2027)));
  const W = 320, L = 8, R = 8, lh = 26, top = 6, h = top + lanes.length * lh + 22;
  const x = (y: number) => L + (y - y0) / Math.max(1, y1 - y0) * (W - L - R);
  const col: Record<string, string> = { D: 'var(--D)', R: 'var(--R)', I: 'var(--I)', N: 'var(--N)' };
  const ticks = [y0, Math.round((y0 + y1) / 2), y1];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${h}`} role="img" aria-label="Career timeline">
      {lanes.map((k, i) => { const yy = top + i * lh; return (
        <Fragment key={k}>
          <text className="tl" x={L} y={yy + 9} textAnchor="start">{ROLE[k]}</text>
          {T.filter((t) => t[0] === k).map((t, j) => { const a = x(t[1]), b = Math.max(a + 3, x(Math.min(t[2] || 2027, 2027))); return <rect key={j} x={a.toFixed(1)} y={yy + 12} width={(b - a).toFixed(1)} height={9} rx={3} style={{ fill: col[PCODE(t[5])] }}><title>{`${t[5] || ''} ${t[1]}–${t[2]}`}</title></rect>; })}
        </Fragment>); })}
      {ticks.map((t, i) => <text key={i} className="tl" x={x(t).toFixed(1)} y={h - 5} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}>{t > 2026 ? 'Now' : t}</text>)}
    </svg>
  );
}

function CareerSection({ p }: { p: Mem }) {
  const b = p.bl, l = p.wl?.length ? p.wl[p.wl.length - 1] : null;
  const summary = <>
    In office {p.years} year{p.years === 1 ? '' : 's'}{p.chambers.length > 1 ? ' across the House and Senate' : ''}.
    {b ? <> Wrote <b>{ord(b.n)}</b> bills, <b>{ord(b.law)}</b> became law.</> : null}
    {p.raisedAll ? <> Raised <b>{M(p.raisedAll)}</b> over {p.fec.length} campaigns.</> : null}
    {l ? <> Estimated net worth about <b>{M(Math.max(0, (l[1] + l[2]) / 2 - (l[3] + l[4]) / 2))}</b>.</> : null}
  </>;
  return <section className="sec"><div className="topics"><Topic cat="confirm" title="Whole career" topic="career" summary={summary}><div style={{ marginTop: 4 }}><Timeline p={p} /></div></Topic></div></section>;
}
