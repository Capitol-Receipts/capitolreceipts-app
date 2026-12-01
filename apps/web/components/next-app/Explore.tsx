// Search scopes: Congress, Senate, House and Appointees lists (port of core.js explore()).
import { useEffect, useMemo, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { loadNoms } from '../../lib/next-app/hist';
import { Mem, pct } from '../../lib/next-app/member';
import { MemRow } from './Detail';
import { Chev } from './MemberTabs';
import { PartyCompare } from './Results';
import { HistoryPage } from './History';
import { NAVINIT, takeInit } from './navinit';

type Spec<T> = [string, (x: T) => any, ((x: T) => any) | null, number];
const MSORT: Record<string, Spec<Mem>> = {
  name: ['Name', (m) => m.last, null, 1],
  missed: ['Votes missed', (m) => m.missed, (m) => pct(m.missed, 1), -1],
  raised: ['Money raised', (m) => m.money?.rec, (m) => M(m.money?.rec), -1],
  trades: ['Stock trades', (m) => m.tradeN, (m) => (m.tradeN ?? 0).toLocaleString(), -1],
  comm: ['Trades tied to committees', (m) => m.commTrades, (m) => m.commTrades, -1],
  ethics: ['Ethics statements', (m) => m.ethN, (m) => m.ethN, -1],
  small: ['Small-donor share', (m) => m.smallShare, (m) => pct(m.smallShare), -1],
  pac: ['PAC share', (m) => m.pacShare, (m) => pct(m.pacShare), -1],
  breaks: ['Breaks with party', (m) => m.breaks, (m) => pct(m.breaks, 1), -1],
  rev: ['Former staff lobbying', (m) => m.revN, (m) => m.revN, -1],
  cash: ['Cash on hand', (m) => m.money?.coh, (m) => M(m.money?.coh), -1],
  years: ['Years in Congress', (m) => m.years, (m) => m.years + ' yrs', -1],
  age: ['Age', (m) => m.age, (m) => m.age, -1],
};
const NSORT: Record<string, Spec<any>> = {
  waivers: ['Conflict waivers', (n) => n.waivers, (n) => n.waivers + (n.waivers === 1 ? ' waiver' : ' waivers'), -1],
  newest: ['Newest', (n) => n.d, null, -1], oldest: ['Oldest', (n) => n.d, null, 1],
  close: ['Closest vote', (n) => n.margin, (n) => `${n.y}–${n.n}`, 1],
  cross: ['Most crossovers', (n) => n.crossN, (n) => n.crossN + ' crossed', -1],
  name: ['Name', (n) => n.name.split(' ').pop(), null, 1],
};
function sortList<T>(list: T[], spec: Spec<T> | undefined, dir: number | null) {
  if (!spec) return list; const d = dir ?? spec[3];
  return [...list].sort((a, b) => { const x = spec[1](a), y = spec[1](b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * d; });
}
const SortIcon = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4v16M3 16l4 4 4-4M17 20V4m-4 4 4-4 4 4" /></svg>;
function SortBar<T>({ specs, cur, dir, onSort, onDir }: { specs: Record<string, Spec<T>>; cur: string; dir: number | null; onSort: (k: string) => void; onDir: () => void }) {
  const d = dir ?? specs[cur][3];
  return <div className="sortbar"><label className="sortsel">{SortIcon}<select aria-label="Sort by" value={cur} onChange={(e) => onSort(e.target.value)}>{Object.entries(specs).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></label>
    <button className="dirbtn" aria-label="Reverse order" onClick={onDir}>{d === 1 ? 'Low to high' : 'High to low'}</button></div>;
}

const NCATS = ['All', 'Cabinet', 'Agency leaders', 'Judges', 'Ambassadors', 'Prosecutors & marshals'];
export function Explore({ scope, list, q }: { scope: string; list: Mem[]; q: string }) {
  const [party, setParty] = useState(takeInit('party', 'All')), [msort, setMsort] = useState(MSORT[NAVINIT.msort || ''] ? NAVINIT.msort! : 'name'), [mdir, setMdir] = useState<number | null>(null);
  const [ncat, setNcat] = useState(takeInit('ncat', 'All')), [nsort, setNsort] = useState('newest'), [ndir, setNdir] = useState<number | null>(null), [lim, setLim] = useState(60);
  const [noms, setNoms] = useState<any[] | null>(null);
  useEffect(() => { if (scope === 'Appointees') loadNoms().then(setNoms).catch(() => setNoms([])); }, [scope]);
  useEffect(() => setLim(60), [scope, q, party, ncat]);
  if (scope === 'History') return <HistoryPage q={q} />;
  const ql = q.trim().toLowerCase();
  const hero = useMemo(() => {
    const n = list.length, sen = list.filter((m) => m.chamber === 'Senate').length, hou = n - sen;
    return ({ Congress: ['Everyone in Congress', `${n} members · ${sen} senators and ${hou} in the House`, 'bg-capitol'], Senate: ['The Senate', `${sen} senators, two from each state`, 'bg-capfull'], House: ['The House', `${hou} members, each representing a district`, 'bg-house'], Appointees: ['Appointees', `${noms ? noms.length : ''} people the Senate confirmed since January 2025`, 'bg-white'] } as Record<string, string[]>)[scope];
  }, [list, scope, noms]);
  const banner = hero && <div className={'lbanner ' + hero[2] + ' pghero'} style={{ marginTop: 12 }}><h1>{hero[0]}</h1><span>{hero[1]}</span></div>;
  if (scope === 'Appointees') {
    if (!noms) return <>{banner}<div className="calm">Loading…</div></>;
    const rows = sortList(noms.filter((n) => (ncat === 'All' || n.cat === ncat) && (!ql || (n.search || `${n.name} ${n.pos}`).toLowerCase().includes(ql))), NSORT[nsort], ndir);
    const vf = NSORT[nsort][2];
    return <>{banner}
      <div className="chipsrow">{NCATS.map((c) => <button key={c} aria-pressed={c === ncat} onClick={() => setNcat(c)}>{c}</button>)}</div>
      <SortBar specs={NSORT} cur={nsort} dir={ndir} onSort={(k) => { setNsort(k); setNdir(null); }} onDir={() => setNdir((ndir ?? NSORT[nsort][3]) * -1)} />
      <div className="sec" style={{ marginTop: 14 }}><div className="sh"><h2>Confirmed by the Senate</h2><span className="cap" style={{ padding: 0 }}>{rows.length}</span></div>
        <div className="group">{rows.slice(0, lim).map((n) => <button key={n.id} className="row" data-n={n.id}><span className="av N">{n.initials}</span><span style={{ minWidth: 0 }}><span className="t">{n.name}</span><br /><span className="s">{n.pos}</span></span><span style={{ display: 'flex', gap: 10, alignItems: 'center' }}><span className="val" style={{ fontSize: 17 }}>{vf ? vf(n) : `${n.y}–${n.n}`}</span><Chev /></span></button>)}{!rows.length && <div className="empty">No one matches that search.</div>}</div>
        {rows.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}
        <div className="cap">Everyone the Senate confirmed by recorded vote since January 2025. Many lower-level posts are approved without a recorded vote and aren't listed.</div></div></>;
  }
  const inScope = list.filter((m) => scope === 'Senate' ? m.chamber === 'Senate' : scope === 'House' ? m.chamber === 'House' : true).filter((m) => party === 'All' || m.party === party).filter((m) => !ql || `${m.name} ${m.full || ''} ${m.state} ${m.stateName} ${m.partyName}`.toLowerCase().includes(ql));
  const rows = sortList(inScope, MSORT[msort], mdir);
  const vf = MSORT[msort][2];
  return <>{banner}
    <div className="chipsrow">{[['All', 'All parties'], ['D', 'Democrats'], ['R', 'Republicans'], ['I', 'Independents']].map(([k, l]) => <button key={k} aria-pressed={k === party} onClick={() => setParty(k)}>{l}</button>)}</div>
    {party === 'All' && msort === 'name' && <PartyCompare ms={inScope} title={scope === 'Senate' ? 'Senate: Democrats vs Republicans' : scope === 'House' ? 'House: Democrats vs Republicans' : ql ? 'Democrats vs Republicans in these results' : 'Congress: Democrats vs Republicans'} />}
    <div className="sec" id="listtop"><div className="sh"><h2>{ql ? 'Members of Congress' : scope === 'Senate' ? 'Senators' : scope === 'House' ? 'House members' : 'All of Congress'}</h2><span className="cap" style={{ padding: 0 }}>{rows.length}</span></div>
      <SortBar specs={MSORT} cur={msort} dir={mdir} onSort={(k) => { setMsort(k); setMdir(null); }} onDir={() => setMdir((mdir ?? MSORT[msort][3]) * -1)} />
      <div className="group" style={{ marginTop: 10 }}>{rows.slice(0, lim).map((m) => <MemRow key={m.id} m={m} right={vf ? vf(m) : undefined} />)}{!rows.length && <div className="empty">No one matches that search.</div>}</div>
      {rows.length > lim && <button className="more" onClick={() => setLim(lim + 100)}>Show {Math.min(rows.length - lim, 100)} more</button>}</div></>;
}
void ord;
