// History scope: past members, past appointees, presidents & VPs (port of hist.js historyScreen).
import { takeInit } from './navinit';
import { useEffect, useMemo, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { Hist, ROLE_SHORT, loadHist, yrsTxt } from '../../lib/next-app/hist';
import { pct } from '../../lib/next-app/member';
import { initialsFace } from './Detail';
import { CAT } from './Member';
import { Chev } from './MemberTabs';

const HY_MIN = 1789, HY_MAX = new Date().getFullYear();
const PRESETS: [string, number, number][] = [['All time', HY_MIN, HY_MAX], ['Since 2000', 2000, HY_MAX], ['1950–1999', 1950, 1999], ['1900–1949', 1900, 1949], ['Civil War', 1861, 1865], ['1850–1899', 1850, 1899], ['1789–1849', HY_MIN, 1849]];
type Spec = [string, (x: any) => any, ((x: any) => any) | null, number];
const HSORT: Record<string, Spec> = {
  recent: ['Most recent', (p) => p.lastY || 0, null, -1], years: ['Longest serving', (p) => p.years, (p) => p.years + ' yrs', -1],
  laws: ['Most bills became law', (p) => p.laws, (p) => p.laws, -1],
  missed: ['Most votes missed', (p) => p.missRate != null && p.elig >= 500 ? p.missRate : null, (p) => pct(p.missRate, 1), -1],
  loyal: ['Most independent', (p) => p.loyal != null && p.pvN >= 300 ? 1 - p.loyal : null, (p) => pct(1 - p.loyal, 0), -1],
  raised: ['Most money raised', (p) => p.raisedAll, (p) => M(p.raisedAll), -1], oldest: ['Earliest', (p) => p.firstY, null, 1],
  name: ['Name', (p) => p.l || p.n.split(' ').pop(), null, 1],
};
const ASORT: Record<string, Spec> = {
  recent: ['Most recent', (a) => a.ly || 0, null, -1], close: ['Closest vote', (a) => a.margin, (a) => `${a.vote.y}–${a.vote.nn}`, 1],
  oldest: ['Earliest', (a) => a.fy || 9999, null, 1], name: ['Name', (a) => a.n.split(' ').pop(), null, 1],
};
function sortList(list: any[], spec: Spec | undefined, dir: number | null) {
  if (!spec) return list; const d = dir ?? spec[3];
  return [...list].sort((a, b) => { const x = spec[1](a), y = spec[1](b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * d; });
}
const caret = <svg className="ddc" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const tick = <svg className="ddt" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

function Dd({ k, label, value, active, open, setOpen, wide, children }: { k: string; label: string; value: string; active: boolean; open: string | null; setOpen: (k: string | null) => void; wide?: boolean; children: React.ReactNode }) {
  const o = open === k;
  return <div className={'dd' + (o ? ' open' : '') + (wide ? ' wide' : '')}><button className={'ddb' + (active ? ' on' : '')} aria-haspopup="true" aria-expanded={o} onClick={() => setOpen(o ? null : k)}><span className="ddl">{label}</span><span className="ddv">{value}</span>{caret}</button><div className="ddm" role="menu">{children}</div></div>;
}
const Opts = ({ opts, cur, on }: { opts: [string, string, string?][]; cur: string; on: (k: string) => void }) => <>{opts.map(([k, l, dot]) => <button key={k} role="menuitemradio" className="ddo" aria-checked={k === cur} onClick={() => on(k)}>{dot ? <i style={{ background: `var(--${dot})` }} /> : null}<span>{l}</span>{k === cur ? tick : null}</button>)}</>;
const hFace = (p: any, s = 44) => initialsFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc, s);

export function HistoryPage({ q }: { q: string }) {
  const [H, setH] = useState<Hist | null>(null), [err, setErr] = useState(false);
  const [hk, setHk] = useState(takeInit('hk', 'members')), [y0, setY0] = useState(HY_MIN), [y1, setY1] = useState(HY_MAX), [party, setParty] = useState('All'), [ch, setCh] = useState('All');
  const [hsort, setHsort] = useState('recent'), [hdir, setHdir] = useState<number | null>(null), [asort, setAsort] = useState('recent'), [adir, setAdir] = useState<number | null>(null), [acat, setAcat] = useState('All');
  const [pop, setPop] = useState<string | null>(null), [lim, setLim] = useState(60);
  useEffect(() => { loadHist().then(setH).catch(() => setErr(true)); }, []);
  useEffect(() => setLim(60), [hk, q, party, ch, acat, y0, y1]);
  const PASTS = useMemo(() => H ? H.people : [], [H]);
  const APPS = useMemo(() => H ? H.apps : [], [H]);
  const HC = useMemo(() => H ? H.current : {}, [H]);
  const EXEC = useMemo(() => [...PASTS, ...Object.values(HC)].filter((p: any) => p.isExec).sort((a: any, b: any) => { const f = (x: any) => x.t.find((t: any[]) => t[0] === 'P' || t[0] === 'V'); return f(b)[1] - f(a)[1]; }), [PASTS, HC]);
  const hyOn = y0 > HY_MIN || y1 < HY_MAX;
  const overlap = (a: number, b?: number) => (b ?? a) >= y0 && a <= y1;
  const memberIn = (p: any) => (p.t || []).some((t: any[]) => (t[0] === 'H' || t[0] === 'S') && (ch === 'All' || t[0] === ch) && overlap(t[1], Math.min(t[2] || t[1], HY_MAX)));
  const ql = q.trim().toLowerCase();
  const hist = useMemo(() => {
    const lo = Math.floor(HY_MIN / 10) * 10, n = Math.floor(HY_MAX / 10) - lo / 10 + 1; const out: Record<string, { lo: number; c: number[] }> = {};
    for (const kind of ['members', 'apps', 'exec']) { const c = new Array(n).fill(0); const add = (a?: number, b?: number) => { if (!a) return; for (let d = Math.floor(Math.max(a, HY_MIN) / 10); d <= Math.floor(Math.min(b || a, HY_MAX) / 10); d++) c[d - lo / 10]++; };
      if (kind === 'members') PASTS.forEach((p: any) => { if (!p.chambers.length) return; const sp = (p.t || []).filter((t: any[]) => t[0] === 'H' || t[0] === 'S'); if (sp.length) add(Math.min(...sp.map((t: any[]) => t[1])), Math.max(...sp.map((t: any[]) => t[2] || t[1]))); });
      else if (kind === 'apps') APPS.forEach((a: any) => add(a.fy, a.ly || a.fy));
      else EXEC.forEach((p: any) => p.t.filter((t: any[]) => t[0] === 'P' || t[0] === 'V').forEach((t: any[]) => add(t[1], t[2])));
      out[kind] = { lo, c }; }
    return out;
  }, [PASTS, APPS, EXEC]);
  const banner = <div className="lbanner bg-old pghero" style={{ marginTop: 12 }}><h1>History</h1><span>Every member since 1789, every president, and their appointees</span></div>;
  if (!H) return <>{banner}<div className="calm" style={{ marginTop: 14 }}>{err ? 'Couldn’t load the history records. Try reloading.' : 'Loading 236 years of records…'}</div></>;
  const yv = hyOn ? (y0 === y1 ? `${y0}` : `${y0}–${y1 === HY_MAX ? 'now' : y1}`) : 'All';
  const setYears = (a: number, b: number) => { a = Math.min(Math.max(Math.round(a) || HY_MIN, HY_MIN), HY_MAX); b = Math.min(Math.max(Math.round(b) || HY_MAX, HY_MIN), HY_MAX); if (a > b) [a, b] = [b, a]; setY0(a); setY1(b); };
  const kind = hk;
  const { lo, c } = hist[kind], mx = Math.max(...c, 1), span = HY_MAX - HY_MIN, pc = (y: number) => ((y - HY_MIN) / span * 100).toFixed(2);
  const yearCard = <div className="yrcard" id="yrcard" style={{ ['--a' as any]: pc(y0), ['--b' as any]: pc(y1) }}>
    <div className="yrtop"><div><span className="yrk">In office during</span><b className="yrval">{hyOn ? (y0 === y1 ? `${y0}` : `${y0} – ${y1 === HY_MAX ? 'today' : y1}`) : 'All years'}</b></div></div>
    <div className="yrhist" aria-hidden="true">{c.map((v, i) => { const d = lo + i * 10; return <i key={d} className={d + 9 >= y0 && d <= y1 ? 'on' : ''} data-d={d} style={{ height: Math.max(4, v / mx * 100).toFixed(1) + '%' }} />; })}</div>
    <div className="yrslide"><span className="trk" /><span className="rng" /><input type="range" min={HY_MIN} max={HY_MAX} value={y0} aria-label="Start year" onChange={(e) => setYears(+e.target.value, y1)} /><input type="range" min={HY_MIN} max={HY_MAX} value={y1} aria-label="End year" onChange={(e) => setYears(y0, +e.target.value)} /></div>
    <div className="yrins"><label><span>From</span><input inputMode="numeric" maxLength={4} value={y0} aria-label="From year" onChange={(e) => setY0(+e.target.value.replace(/\D/g, '') || HY_MIN)} onBlur={() => setYears(y0, y1)} /></label><span className="yrdash">–</span><label><span>To</span><input inputMode="numeric" maxLength={4} value={y1} aria-label="To year" onChange={(e) => setY1(+e.target.value.replace(/\D/g, '') || HY_MAX)} onBlur={() => setYears(y0, y1)} /></label></div>
    <div className="yrpre">{PRESETS.map(([l, a, b]) => <button key={l} aria-pressed={y0 === a && y1 === b} onClick={() => setYears(a, b)}>{l}</button>)}</div></div>;
  const sortDD = (specs: Record<string, Spec>, cur: string, dir: number | null, onK: (k: string) => void, onD: (d: number) => void) => { const d = dir ?? specs[cur][3]; return <Dd k="sort" label="Sort" value={specs[cur][0]} active={false} open={pop} setOpen={setPop}>
    <Opts opts={Object.entries(specs).map(([k, v]) => [k, v[0]] as [string, string])} cur={cur} on={(k) => { onK(k); setPop(null); }} /><div className="ddsep" /><div className="dddir"><button aria-pressed={d === -1} onClick={() => onD(-1)}>High to low</button><button aria-pressed={d === 1} onClick={() => onD(1)}>Low to high</button></div></Dd>; };
  const fbar = (extra: React.ReactNode) => <div className="fbar"><Dd k="years" label="Years" value={yv} active={hyOn} open={pop} setOpen={setPop} wide>{yearCard}<button className="dddone" onClick={() => setPop(null)}>Done</button></Dd>{extra}</div>;
  const sum = (n: number, act: boolean, reset: () => void) => <div className="hsum"><span><b>{ord(n)}</b> people</span>{act && <button onClick={reset}>Clear all filters</button>}</div>;
  const topBy = (arr: any[], f: (p: any) => number) => arr.reduce((b, p) => (f(p) || 0) > ((b && f(b)) || 0) ? p : b, null as any);
  const archive = () => {
    const all = [...PASTS, ...Object.values(HC)], lng = topBy(all, (p) => p.years), law = topBy(all, (p) => p.laws);
    const rej = APPS.filter((a: any) => a.rejected && a.off?.length).sort((a: any, b: any) => (b.vote?.d || '').localeCompare(a.vote?.d || ''));
    const tie = APPS.filter((a: any) => a.vote && a.vote.y === a.vote.nn).sort((a: any, b: any) => b.vote.d.localeCompare(a.vote.d));
    const cards: any[] = [];
    if (lng) cards.push({ p: lng, cat: 'votes', kick: 'Longest in Congress, ever', big: lng.years + ' years', text: `${lng.n} served from ${lng.firstY} to ${lng.lastY > 2026 ? 'today' : lng.lastY}.` });
    if (law) cards.push({ p: law, cat: 'confirm', kick: 'Most bills made law', big: ord(law.laws), text: `bills written by ${law.n} became law, the most of anyone since 1947.` });
    if (rej[0]) cards.push({ a: rej[0], cat: 'ethics', kick: 'Turned down by the Senate', big: `${rej[0].vote.y}–${rej[0].vote.nn}`, text: `${rej[0].n} was rejected for ${rej[0].vote.pos} in ${rej[0].vote.d.slice(0, 4)}. ${rej.length} top nominees have been voted down.` });
    if (tie[0]) cards.push({ a: tie[0], cat: 'confirm', kick: 'Dead-even votes', big: `${tie.length}`, text: `nominations tied in the Senate since 1789. Most recent: ${tie[0].n}, ${tie[0].vote.d.slice(0, 4)}.` });
    return <section className="sec"><div className="sh"><h2>From the archives</h2></div><div className="carousel">{cards.map((cd, i) => { const who = cd.p || cd.a; const attr = cd.p ? (HC[cd.p.id] ? { 'data-p': cd.p.id } : { 'data-hp': cd.p.id }) : { 'data-ha': cd.a.id };
      return <button key={i} className={'hcard c-' + cd.cat} {...attr}><div className="sk">{CAT[cd.cat].icon}<span>{cd.kick}</span></div><div className="sbig">{cd.big}</div><p>{cd.text}</p><div className="who">{hFace(who, 40)}<span><b>{who.n}</b><br /><span>{cd.p ? ((cd.p.t.at(-1) || [])[5] || '') : (who.ttl || '')}</span></span></div></button>; })}</div></section>;
  };
  const resetM = () => { setY0(HY_MIN); setY1(HY_MAX); setParty('All'); setCh('All'); };
  const PO: [string, string, string?][] = [['All', 'All parties'], ['D', 'Democrats', 'D'], ['R', 'Republicans', 'R'], ['I', 'Independents', 'I'], ['O', 'Other parties', 'N']];
  const CO: [string, string][] = [['All', 'Both chambers'], ['S', 'Senate'], ['H', 'House']];
  let body: React.ReactNode;
  if (hk === 'members') {
    const act = hyOn || party !== 'All' || ch !== 'All';
    const list = sortList(PASTS.filter((p: any) => p.chambers.length && (party === 'All' || (party === 'O' ? p.pc === 'N' : p.pc === party)) && ((!hyOn && ch === 'All') || memberIn(p)) && (!ql || (p.search || p.n.toLowerCase()).includes(ql))), HSORT[hsort], hdir);
    const vf = HSORT[hsort][2];
    body = <>{fbar(<>
      <Dd k="party" label="Party" value={party === 'All' ? 'All' : PO.find((o) => o[0] === party)![1]} active={party !== 'All'} open={pop} setOpen={setPop}><Opts opts={PO} cur={party} on={(k) => { setParty(k); setPop(null); }} /></Dd>
      <Dd k="chamber" label="Chamber" value={ch === 'All' ? 'Both' : CO.find((o) => o[0] === ch)![1]} active={ch !== 'All'} open={pop} setOpen={setPop}><Opts opts={CO} cur={ch} on={(k) => { setCh(k); setPop(null); }} /></Dd>
      {sortDD(HSORT, hsort, hdir, (k) => { setHsort(k); setHdir(null); }, setHdir)}</>)}
      {!ql && !act && archive()}
      <div className="sec"><div className="sh"><h2>Former members of Congress</h2></div>{sum(list.length, act, resetM)}
        <div className="group" style={{ marginTop: 10 }}>{list.slice(0, lim).map((p: any) => { const last = p.t[p.t.length - 1] || []; return <button key={p.id} className="row" data-hp={p.id}>{hFace(p)}<span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{[ROLE_SHORT[last[0]], last[3], p.firstY ? yrsTxt(p.firstY, p.lastY) : null, last[5]].filter(Boolean).join(' · ')}</span></span><span className="rr">{vf ? <span className="val">{vf(p)}</span> : null}<Chev /></span></button>; })}{!list.length && <div className="empty">No one matches these filters.</div>}</div>
        {list.length > lim && <button className="more" onClick={() => setLim(lim + 100)}>Show {Math.min(list.length - lim, 100)} more</button>}
        <div className="cap">Everyone who has served in the House or Senate since 1789. The year filter matches anyone holding a seat at any point in that period. Bills are tracked from 1947, campaign money from 1980, individual stock trades from 2012.</div></div></>;
  } else if (hk === 'apps') {
    const cats = ['All', 'Cabinet & top officials', 'Judges', 'Senate votes', 'Ethics filings'];
    const act = hyOn || acat !== 'All';
    let base = APPS.filter((a: any) => (acat === 'All' || a.cat === acat) && (!hyOn || (a.fy ? overlap(a.fy, a.ly || a.fy) : false)) && (!ql || (a.search || a.n.toLowerCase()).includes(ql)));
    if (asort === 'close') base = base.filter((a: any) => a.vote);
    const list = sortList(base, ASORT[asort], adir), vf = ASORT[asort][2];
    body = <>{fbar(<><Dd k="type" label="Type" value={acat === 'All' ? 'All' : acat} active={acat !== 'All'} open={pop} setOpen={setPop}><Opts opts={cats.map((x) => [x, x === 'All' ? 'All types' : x] as [string, string])} cur={acat} on={(k) => { setAcat(k); setPop(null); }} /></Dd>{sortDD(ASORT, asort, adir, (k) => { setAsort(k); setAdir(null); }, setAdir)}</>)}
      {!ql && !act && archive()}
      <div className="sec"><div className="sh"><h2>Past appointees</h2></div>{sum(list.length, act, () => { setY0(HY_MIN); setY1(HY_MAX); setAcat('All'); })}
        <div className="group" style={{ marginTop: 10 }}>{list.slice(0, lim).map((a: any) => <button key={a.id} className="row" data-ha={a.id}>{hFace(a)}<span style={{ minWidth: 0 }}><span className="t">{a.n}</span><br /><span className="s clamp">{[a.ttl, a.fy ? yrsTxt(a.fy, a.ly) : null].filter(Boolean).join(' · ')}</span></span><span className="rr">{vf ? <span className="val">{vf(a)}</span> : a.vote ? <span className="val">{a.vote.y}–{a.vote.nn}</span> : null}<Chev /></span></button>)}{!list.length && <div className="empty">No one matches these filters.</div>}</div>
        {list.length > lim && <button className="more" onClick={() => setLim(lim + 100)}>Show {Math.min(list.length - lim, 100)} more</button>}
        <div className="cap">Cabinet members and top officials since 1789, every federal judge, every nominee who got a recorded Senate vote, and officials who filed ethics reports since 2016.</div></div></>;
  } else {
    const list = EXEC.filter((p: any) => (!hyOn || (p.t || []).some((t: any[]) => (t[0] === 'P' || t[0] === 'V') && overlap(t[1], Math.min(t[2] || t[1], HY_MAX)))) && (!ql || (p.search || p.n.toLowerCase()).includes(ql)));
    body = <>{fbar(null)}<div className="sec"><div className="sh"><h2>Presidents & vice presidents</h2></div>{sum(list.length, hyOn, () => { setY0(HY_MIN); setY1(HY_MAX); })}
      <div className="group" style={{ marginTop: 10 }}>{list.map((p: any) => { const ex = p.t.filter((t: any[]) => t[0] === 'P' || t[0] === 'V'); const r = ex.map((t: any[]) => `${t[0] === 'P' ? 'President' : 'VP'} ${t[1]}–${t[2] > 2026 ? 'now' : t[2]}`);
        return <button key={p.id} className="row" {...(HC[p.id] ? { 'data-p': p.id } : { 'data-hp': p.id })}>{hFace(p)}<span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{[...new Set(r)].slice(0, 2).join(' · ')}{ex[0]?.[5] ? ' · ' + ex.at(-1)[5] : ''}</span></span><span className="rr"><Chev /></span></button>; })}{!list.length && <div className="empty">No one matches these filters.</div>}</div></div></>;
  }
  return <>{banner}<div className="hseg" role="tablist">{([['members', 'Members', ord(PASTS.length)], ['apps', 'Appointees', ord(APPS.length)], ['exec', 'Presidents & VPs', String(EXEC.length)]] as const).map(([k, l, n]) => <button key={k} role="tab" aria-selected={k === hk} onClick={() => { setHk(k); setPop(null); }}>{l}<small>{n}</small></button>)}</div>{body}</>;
}
