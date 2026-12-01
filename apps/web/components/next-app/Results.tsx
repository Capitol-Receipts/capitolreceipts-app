import { ReactNode, useEffect, useMemo, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { ST, fmtISO } from '../../lib/next-app/format';
import { Mem, PARTYNAME, pct } from '../../lib/next-app/member';
import { Face } from './Member';
import { Hist, Pages, bkParse, billStatus, congLabel, loadHist, loadNoms, loadPages, ROLE_SHORT, yrsTxt } from '../../lib/next-app/hist';

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const lev1 = (a: string, b: string) => { // true when a and b differ by at most one edit
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
};
/** 0-100: how well the query matches a name. */
function score(name: string, q: string): number {
  const n = fold(name), qs = fold(q);
  if (!qs) return 0;
  if (n === qs) return 100;
  const nw = n.split(' '), qw = qs.split(' ');
  if (n.startsWith(qs)) return 92;
  let tot = 0;
  for (const t of qw) {
    let best = 0;
    for (const w of nw) { if (w === t) best = Math.max(best, 90); else if (w.startsWith(t)) best = Math.max(best, 80); else if (t.length >= 5 && lev1(t, w)) best = Math.max(best, 62); }
    if (!best && t.length >= 3 && n.includes(t)) best = 55;
    if (!best) return 0;
    tot += best;
  }
  return Math.round(tot / qw.length);
}
const partyLine = (m: Mem) => `${m.partyName} · ${m.chamber === 'Senate' ? 'Senator' : m.delegate ? 'Delegate' : 'Rep.'} · ${m.chamber === 'Senate' ? m.stateName : m.state + (m.district ? '-' + m.district : '')}`;
const mark = (t: string, q: string): ReactNode => {
  const i = t.toLowerCase().indexOf(q.trim().toLowerCase());
  return i < 0 || !q.trim() ? t : <>{t.slice(0, i)}<mark>{t.slice(i, i + q.trim().length)}</mark>{t.slice(i + q.trim().length)}</>;
};
const Chev = () => <svg className="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" /></svg>;

export function PartyCompare({ ms, title }: { ms: Mem[]; title: string }) {
  const D = ms.filter((m) => m.party === 'D'), R = ms.filter((m) => m.party === 'R');
  if (D.length + R.length < 3 || !D.length || !R.length) return null;
  const avg = (a: Mem[], f: (m: Mem) => number | null | undefined) => { const v = a.map(f).filter((x): x is number => x != null && !isNaN(x)); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
  const tot = (a: Mem[], f: (m: Mem) => number | undefined) => a.reduce((x, m) => x + (f(m) || 0), 0);
  const rows: [string, (a: Mem[]) => number | null, (n: number) => string][] = [
    ['Members', (a) => a.length, (n) => ord(n)],
    ['Avg. raised for 2026', (a) => avg(a, (m) => m.money?.rec), M],
    ['Stock trades', (a) => tot(a, (m) => m.tradeN), (n) => ord(n)],
    ['Trades tied to committees', (a) => tot(a, (m) => m.commTrades), (n) => ord(n)],
    ['Avg. votes missed', (a) => avg(a, (m) => (m.elig >= 50 ? m.missed : null)), (n) => pct(n, 1)],
    ['Votes with own party', (a) => avg(a, (m) => (m.unityN >= 50 ? m.unity : null)), (n) => pct(n, 0)],
    ['Ex-staff now lobbyists', (a) => tot(a, (m) => m.revN), (n) => ord(n)],
  ];
  const others = ms.length - D.length - R.length;
  return (
    <section className="sec pcmp wide">
      <div className="sh"><h2>{title}</h2><span className="pkey"><span className="d">Democrats</span><span className="r">Republicans</span>{others > 0 && <em>+{others} independent{others > 1 ? 's' : ''}</em>}</span></div>
      <div className="pctiles">{rows.map(([l, f, fmt]) => {
        const d = f(D), r = f(R); if (d == null && r == null) return null;
        const t = (d || 0) + (r || 0) || 1, dp = Math.round((d || 0) / t * 100);
        const lead = Math.abs((d || 0) - (r || 0)) / Math.max(d || 0, r || 0, 1) < 0.05 ? '' : (d || 0) > (r || 0) ? 'D' : 'R';
        return <div className="pct" key={l}><span className="pctl">{l}</span><div className="pctv"><b className={'d ' + (lead === 'D' ? 'hi' : '')}>{d == null ? '—' : fmt(d)}</b><b className={'r ' + (lead === 'R' ? 'hi' : '')}>{r == null ? '—' : fmt(r)}</b></div><div className="pcts"><i className="d" style={{ width: dp + '%' }} /><i className="r" style={{ width: 100 - dp + '%' }} /></div></div>;
      })}</div>
    </section>
  );
}

const iconFace = (initials: string, cls: string, size = 44) => <span className={'face fb ' + cls} style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>{initials}</span>;
const words = (q: string) => fold(q).split(' ').filter(Boolean);
/** Text search for long lists: every word must appear; best name match first. */
function rank<T>(items: T[] | undefined, textOf: (x: T) => string, q: string, tie?: (a: T, b: T) => number, cap = 5000, fuzzy = false): T[] {
  if (!items) return [];
  const ws = words(q); if (!ws.length) return [];
  const out: [T, number][] = [];
  for (const it of items) { const t = fold(textOf(it)); let ok = ws.every((w) => t.includes(w)); if (!ok && fuzzy) { const tw = t.split(' '); ok = ws.every((w) => t.includes(w) || (w.length >= 5 && tw.some((x) => lev1(w, x) || x.startsWith(w.slice(0, -1)) || w.startsWith(x.slice(0, -1)) && x.length >= 5))); } if (ok) out.push([it, 1]); }
  return out.sort((a, b) => b[1] - a[1] || (tie ? tie(a[0], b[0]) : 0)).slice(0, cap).map((x) => x[0]);
}
const ETHC: Record<string, string> = {};

export default function Results({ q, list }: { q: string; list: Mem[] }) {
  const ql = q.trim().toLowerCase();
  const [H, setH] = useState<Hist | null>(null), [G, setG] = useState<Pages | null>(null), [noms, setNoms] = useState<any[] | null>(null);
  const [exp, setExp] = useState<Record<string, number>>({});
  useEffect(() => { let live = true; loadHist().then((h) => live && setH(h)).catch(() => {}); loadPages().then((g) => live && setG(g)).catch(() => {}); loadNoms().then((n) => live && setNoms(n)).catch(() => {}); return () => { live = false; }; }, []);
  useEffect(() => setExp({}), [q]);
  const stateHit = Object.entries(ST).find(([k, v]) => v.toLowerCase() === ql || k.toLowerCase() === ql);
  const billNo = ql.replace(/[.\s]/g, '').match(/^(hr|s|hjres|sjres|hres|sres|hconres|sconres)(\d+)$/);
  const tie = (a: Mem, b: Mem) => (a.chamber === 'Senate' ? -1 : 1) - (b.chamber === 'Senate' ? -1 : 1);
  const mem: [Mem, number][] = billNo ? [] : stateHit
    ? list.filter((m) => m.state === stateHit[0]).map((m) => [m, 65] as [Mem, number]).sort((a, b) => tie(a[0], b[0]))
    : list.map((m) => [m, Math.max(score(m.name, q), score(m.full, q), Math.round(score(`${m.state} ${m.stateName} ${m.partyName} ${m.chamber}`, q) * 0.5))] as [Mem, number]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || tie(a[0], b[0])).slice(0, 60);
  const nomL = useMemo(() => billNo || !noms ? [] : noms.map((n) => [n, Math.max(score(n.name, q), Math.round(score(`${n.pos} ${n.from_ || ''}`, q) * 0.5))] as [any, number]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map((x) => x[0]), [noms, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const past = useMemo(() => billNo || !H ? [] : H.people.filter((p) => p.chambers.length || p.isExec).map((p) => [p, Math.max(score(p.n, q), score(p.f || '', q), Math.round(score(p.search.replace(p.n.toLowerCase(), ''), q) * 0.5))] as [any, number]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || (b[0].lastY || 0) - (a[0].lastY || 0)).slice(0, 80).map((x) => x[0]), [H, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const apps = useMemo(() => billNo || !H ? [] : H.apps.map((a) => [a, Math.max(score(a.n, q), Math.round(score(`${a.ttl || ''} ${a.by || ''}`, q) * 0.45))] as [any, number]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || (b[0].ly || 0) - (a[0].ly || 0)).slice(0, 80).map((x) => x[0]), [H, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const bills = useMemo(() => {
    if (!H) return [] as string[];
    if (billNo) return H.billKeys.filter((k) => { const p = bkParse(k); return p.ty === billNo[1] && p.n === +billNo[2]; }).sort((a, b) => bkParse(b).c - bkParse(a).c);
    if (ql.length < 3) return [];
    return rank(H.billKeys, (k) => H.bills[k][1] || H.bills[k][0], q, (a, b) => ((H.bills[b][10] || {}).L ? 1 : 0) - ((H.bills[a][10] || {}).L ? 1 : 0) || bkParse(b).c - bkParse(a).c, 5000);
  }, [H, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const text = ql.length >= 3 && !billNo && G;
  const lob = useMemo(() => text && G ? rank(Object.values(G.clients), (c) => c.n, q, (a, b) => b.spend - a.spend, 5000, true) : [], [G, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const firms = useMemo(() => text && G ? rank(Object.values(G.firms), (c) => c.n, q, (a, b) => b.inc - a.inc, 5000, true) : [], [G, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const coms = useMemo(() => text && G ? rank(Object.values(G.comm), (c) => (c.short || c.n) + ' ' + (c.jur || ''), q, undefined, 500) : [], [G, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const eth = useMemo(() => text && G ? rank(G.ethics, (e) => e.t, q, undefined, 500, true) : [], [G, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = mem.length + nomL.length + past.length + apps.length + bills.length + lob.length + firms.length + coms.length + eth.length;
  if (!total) return <div className="calm" style={{ marginTop: 18 }}><b>No matches for “{q.trim()}”.</b> Try a last name, a state, a bill number like “H.R. 1”, or a company.</div>;
  const top = !stateHit && mem[0] && mem[0][1] >= 60 ? mem[0][0] : null;
  const rows = mem.map((x) => x[0]).slice(top ? 1 : 0);
  const Section = ({ id, title, items, n, render }: { id: string; title: ReactNode; items: any[]; n: number; render: (x: any, i: number) => ReactNode }) => {
    if (!items.length) return null;
    const shown = Math.min(items.length, exp[id] || n), left = items.length - shown;
    return <section className="sec rsec"><div className="sh"><h2>{title}<span className="rcount">{ord(items.length)}</span></h2></div>
      <div className="group">{items.slice(0, shown).map(render)}</div>
      {left > 0 && <button className="more" onClick={() => setExp((e) => ({ ...e, [id]: shown + 50 }))}>{left > 50 ? `Show 50 more of ${ord(left)}` : `Show all ${ord(items.length)}`}</button>}</section>;
  };
  const chips: [string, string, number][] = ([['mem', 'People', mem.length], ['bills', 'Bills', bills.length], ['lob', 'Lobbying', lob.length + firms.length], ['coms', 'Committees', coms.length], ['noms', 'Appointees', nomL.length + apps.length], ['past', 'History', past.length], ['eth', 'Ethics', eth.length]] as [string, string, number][]).filter((x) => x[2]);
  const jump = (id: string) => { const t = document.getElementById(id); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' }); };
  const Chev2 = Chev;
  let topEl: ReactNode = null;
  if (bills.length && H && /^(hr|s|hjres|sjres)\s*\.?\s*\d+$/i.test(ql.replace(/\./g, ''))) {
    const k = bills[0], b = H.bills[k], p = bkParse(k);
    topEl = <button className="topcard t-violet" data-bk={k}><span className="tck">Bill · {p.label} · {congLabel(p.c)}</span><b>{b[1] || b[0]}</b><span className="tcs">{billStatus(b)[0]} · {ord(b[5])} co-sponsors</span></button>;
  } else if (top) topEl = <button className={'topcard p-' + top.party} data-p={top.id}><Face m={top} size={64} ring={false} /><span className="tcb"><span className="tck">{top.partyName} · {top.chamber === 'Senate' ? 'Senator' : 'Representative'}</span><b>{mark(top.name, q)}</b><span className="tcs">{top.where}{top.money ? ` · raised ${M(top.money.rec)}` : ''}{top.tradeN ? ` · ${ord(top.tradeN)} trades` : ''}</span></span></button>;
  else if (nomL[0] && score(nomL[0].name, q) >= 60 && !stateHit) { const n = nomL[0]; topEl = <button className="topcard t-slate" data-n={n.id}>{iconFace(n.initials || n.name.split(/\s+/).filter((w: string) => /^[A-Z]/.test(w)).map((w: string) => w[0]).filter((_: string, i: number, a: string[]) => i === 0 || i === a.length - 1).join(''), 'nomf', 64)}<span className="tcb"><span className="tck">Appointee · confirmed {n.y}–{n.n}</span><b>{mark(n.name, q)}</b><span className="tcs">{n.pos}</span></span></button>; }
  else if (coms[0] && score(coms[0].short || coms[0].n, q) >= 60) { const c = coms[0]; topEl = <button className="topcard t-teal" data-com={c.id}><span className="tcb"><span className="tck">{c.ch === 'senate' ? 'Senate' : c.ch === 'joint' ? 'Joint' : 'House'} committee</span><b>{mark(c.short || c.n, q)}</b><span className="tcs">{c.mem.length} members</span></span></button>; }
  else if (lob[0] && score(lob[0].n, q) >= 70) { const c = lob[0]; topEl = <button className="topcard t-amber" data-lob={c.id}><span className="tcb"><span className="tck">Lobbying group</span><b>{mark(c.n, q)}</b><span className="tcs">{M(c.spend)} on lobbying{c.nlob ? ` · ${c.nlob} lobbyists` : ''}</span></span></button>; }
  const issue = (k: string) => G?.issue[k] || k;
  const billRow = (k: string) => { const b = H!.bills[k], p = bkParse(k); return <button className="row plain" data-bk={k} key={k} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t clamp">{b[1] || b[0]}</span><span className="s">{p.label} · {congLabel(p.c)} · {billStatus(b)[0]}</span></span><Chev /></button>; };
  return (
    <>
      <div className="rjump">{chips.map(([k, l, n]) => <button key={k} onClick={() => jump('r-' + k)}>{l} <em>{n > 99 ? '99+' : n}</em></button>)}</div>
      {topEl && <section className="sec">{topEl}</section>}
      <PartyCompare ms={mem.map((x) => x[0])} title={stateHit ? `${stateHit[1]}: Democrats vs Republicans` : 'Democrats vs Republicans in these results'} />
      <div id="r-mem" />
      <Section id="mem" title={stateHit ? `Representing ${stateHit[1]}` : 'Members of Congress'} items={rows} n={stateHit ? 12 : 5} render={(m: Mem) => <button className="row" data-p={m.id} key={m.id}><Face m={m} size={44} /><span style={{ minWidth: 0 }}><span className="t">{mark(m.name, q)}</span><br /><span className="s">{partyLine(m)}</span></span><span className="rr"><Chev /></span></button>} />
      <div id="r-bills" />
      {H && <Section id="bills" title="Bills & laws" items={bills} n={5} render={billRow} />}
      <div id="r-lob" />
      <Section id="lob" title="Lobbying groups" items={lob} n={4} render={(c: any) => <button className="row plain" data-lob={c.id} key={c.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{mark(c.n, q)}</span><br /><span className="s">{(c.iss || []).slice(0, 2).map(([k]: any[]) => issue(k)).join(' · ')}</span></span><span className="val" style={{ fontSize: 15 }}>{M(c.spend)}</span><Chev /></button>} />
      <Section id="firms" title="Lobbying firms" items={firms} n={3} render={(f: any) => <button className="row plain" data-firm={f.id} key={f.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span className="t">{mark(f.n, q)}</span><span className="val" style={{ fontSize: 15 }}>{M(f.inc)}</span><Chev /></button>} />
      <div id="r-coms" />
      <Section id="coms" title="Committees" items={coms} n={4} render={(c: any) => <button className="row plain" data-com={c.id} key={c.id} style={{ gridTemplateColumns: '1fr auto' }}><span style={{ minWidth: 0 }}><span className="t">{mark(c.short || c.n, q)}</span><br /><span className="s">{c.ch === 'senate' ? 'Senate' : c.ch === 'joint' ? 'Joint' : 'House'} · {c.mem.length} members</span></span><Chev /></button>} />
      <div id="r-noms" />
      <Section id="noms" title="Appointees since 2025" items={nomL} n={4} render={(n: any) => <button className="row" data-n={n.id} key={n.id}>{iconFace((n.name as string).split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join(''), 'nomf')}<span style={{ minWidth: 0 }}><span className="t">{n.name}</span><br /><span className="s">{n.pos}</span></span><span className="rr"><span className="val">{n.y}–{n.n}</span><Chev /></span></button>} />
      <Section id="apps" title="Past appointees" items={apps} n={4} render={(a: any) => <button className="row" data-ha={a.id} key={a.id}>{iconFace(a.initials, 'nomf')}<span style={{ minWidth: 0 }}><span className="t">{a.n}</span><br /><span className="s clamp">{[a.ttl, a.fy ? yrsTxt(a.fy, a.ly) : null].filter(Boolean).join(' · ')}</span></span><span className="rr">{a.vote ? <span className="val">{a.vote.y}–{a.vote.nn}</span> : null}<Chev /></span></button>} />
      <div id="r-past" />
      <Section id="past" title="Former members & presidents" items={past} n={5} render={(p: any) => { const last = p.t[p.t.length - 1] || []; return <button className="row" data-hp={p.id} key={p.id}>{iconFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc)}<span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{[ROLE_SHORT[last[0]], last[3], p.firstY ? yrsTxt(p.firstY, p.lastY) : null, last[5]].filter(Boolean).join(' · ')}</span></span><span className="rr"><Chev /></span></button>; }} />
      <div id="r-eth" />
      <Section id="eth" title="Ethics reviews" items={eth} n={3} render={(e: any) => <button className="row" data-eth={e.id} key={e.id}><span className="face fb nomf" style={{ width: 44, height: 44, fontSize: 15 }}>§</span><span style={{ minWidth: 0 }}><span className="t clamp">{e.t}</span><span className="s">{fmtISO(e.d)}</span></span><span className="rr"><span className={'tag ' + (ETHC[e.st] === 'No' ? '' : 'off')} style={{ fontSize: 11 }}>{e.st}</span><Chev /></span></button>} />
      <p className="note" style={{ display: 'none' }}>{PARTYNAME.D}</p>
    </>
  );
}
