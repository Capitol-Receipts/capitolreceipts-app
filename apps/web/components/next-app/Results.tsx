import { ReactNode } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { ST } from '../../lib/next-app/format';
import { Mem, PARTYNAME, pct } from '../../lib/next-app/member';
import { Face } from './Member';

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

function PartyCompare({ ms, title }: { ms: Mem[]; title: string }) {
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

export default function Results({ q, list }: { q: string; list: Mem[] }) {
  const ql = q.trim().toLowerCase();
  const stateHit = Object.entries(ST).find(([k, v]) => v.toLowerCase() === ql || k.toLowerCase() === ql);
  const tie = (a: Mem, b: Mem) => (a.chamber === 'Senate' ? -1 : 1) - (b.chamber === 'Senate' ? -1 : 1);
  const mem: [Mem, number][] = stateHit
    ? list.filter((m) => m.state === stateHit[0]).map((m) => [m, 65] as [Mem, number]).sort((a, b) => tie(a[0], b[0]))
    : list.map((m) => [m, Math.max(score(m.name, q), score(m.full, q), Math.round(score(`${m.state} ${m.stateName} ${m.partyName} ${m.chamber}`, q) * 0.5))] as [Mem, number]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || tie(a[0], b[0])).slice(0, 60);
  if (!mem.length) return <div className="calm" style={{ marginTop: 18 }}><b>No matches for “{q.trim()}”.</b> Try a last name, a state, a bill number like “H.R. 1”, or a company.</div>;
  const top = !stateHit && mem[0][1] >= 60 ? mem[0][0] : null;
  const rows = mem.map((x) => x[0]).slice(top ? 1 : 0);
  const shown = rows.slice(0, stateHit ? 12 : 5), left = rows.length - shown.length;
  return (
    <>
      <div className="rjump"><button>People <em>{mem.length > 99 ? '99+' : mem.length}</em></button></div>
      {top && <section className="sec"><button className={'topcard p-' + top.party} data-p={top.id}><Face m={top} size={64} ring={false} /><span className="tcb"><span className="tck">{top.partyName} · {top.chamber === 'Senate' ? 'Senator' : 'Representative'}</span><b>{mark(top.name, q)}</b><span className="tcs">{top.where}{top.money ? ` · raised ${M(top.money.rec)}` : ''}{top.tradeN ? ` · ${ord(top.tradeN)} trades` : ''}</span></span></button></section>}
      <PartyCompare ms={mem.map((x) => x[0])} title={stateHit ? `${stateHit[1]}: Democrats vs Republicans` : 'Democrats vs Republicans in these results'} />
      <section className="sec rsec"><div className="sh"><h2>{stateHit ? `Representing ${stateHit[1]}` : 'Members of Congress'}<span className="rcount">{ord(rows.length)}</span></h2></div>
        <div className="group">{shown.map((m) => <button className="row" data-p={m.id} key={m.id}><Face m={m} size={44} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{partyLine(m)}</span></span><span className="rr"><Chev /></span></button>)}</div>
        {left > 0 && <button className="more">{left > 50 ? `Show 50 more of ${ord(left)}` : `Show all ${ord(rows.length)}`}</button>}
      </section>
      <p className="note" style={{ display: 'none' }}>{PARTYNAME.D}</p>
    </>
  );
}
