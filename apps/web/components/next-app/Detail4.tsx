// State delegation and district history pages (ports of places.js statePage/districtPage), plus the shared race row.
import { useState } from 'react';
import { Race, RESADJ, M, candImg, initials, lastName, leadPair, ord, pc, pviText, raceName } from '../../lib/next-app/elections';
import { ST } from '../../lib/next-app/format';
import { Mem } from '../../lib/next-app/member';
import { Env, Loading, NotFound, useHP } from './Detail';
import { Face, Glance } from './Member';
import { Chev, HBars, Sec } from './MemberTabs';
import { PNav } from './Rankings';

export type Env4 = Env & { races?: Race[] | null };
export const partyLine = (m: Mem) => `${m.partyName} · ${m.chamber === 'Senate' ? 'Senator' : m.delegate ? 'Delegate' : 'Rep.'} · ${m.chamber === 'Senate' ? m.stateName : m.state + (m.district ? '-' + m.district : '')}`;

export function CandFace({ c, size, byId }: { c: Race['c'][number]; size: number; byId: Record<string, Mem> }) {
  const m = c.bg ? byId[c.bg] : null;
  const st = { width: size + 'px', height: size + 'px' };
  if (m) return <img className={'face ring-' + m.party} style={st} src={`/face/${m.id}.webp?v=1`} loading="lazy" decoding="async" alt="" />;
  const fb = <span className={'face fb ring-' + pc(c.p)} style={{ ...st, fontSize: Math.round(size * 0.36) + 'px' }}>{initials(c.n)}</span>;
  if (!c.img) return fb;
  return <span className="cface" style={st}>{fb}<img className={'face ring-' + pc(c.p)} style={st} src={candImg(c.img)} alt="" decoding="async" onLoad={(e) => { if (e.currentTarget.naturalWidth === 1) e.currentTarget.remove(); }} onError={(e) => e.currentTarget.remove()} /></span>;
}
export function RaceRow({ r, byId, sub }: { r: Race; byId: Record<string, Mem>; sub?: string }) {
  const lead = leadPair(r);
  const line = sub || [raceName(r), pviText(r.pvi)].filter(Boolean).join(' · ');
  return <button className="row plain racerow" data-race={r.id}><span className={'rfaces n' + lead.length}>{lead.map((c, i) => <CandFace key={i} c={c} size={40} byId={byId} />)}</span>
    <span style={{ minWidth: 0 }}><span className="t">{lead.length ? lead.map((c, i) => <span key={i}>{i ? <> <span className="rvs">vs</span> </> : null}{lastName(c.n)}</span>) : 'Candidates not set'}</span><span className="s">{line}</span></span>
    {r.res ? <span className="rval"><b className={'p-' + pc(r.res.p)}>{lastName(r.res.w)}</b><small>{r.res.flip ? (RESADJ[r.res.p] || '') + ' gain' : 'won'}</small></span> : <span className="rval"><b>{M(r.ot || 0)}</b><small>outside money</small></span>}<Chev /></button>;
}
export const PlRow = ({ m, right, sub }: { m: Mem; right?: string; sub?: string }) => <button className="row" data-p={m.id} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}><Face m={m} size={40} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{sub || partyLine(m)}</span></span><span className="val">{right || ''}</span><Chev /></button>;

export function StatePage({ st, env }: { st: string; env: Env4 }) {
  const { H } = useHP();
  const name = ST[st]; if (!name) return <NotFound onBack={env.onBack} />;
  const mem = env.list.filter((m) => m.state === st).sort((a, b) => a.chamber === b.chamber ? (+a.district! || 0) - (+b.district! || 0) : a.chamber === 'Senate' ? -1 : 1);
  const sen = mem.filter((m) => m.chamber === 'Senate'), hou = mem.filter((m) => m.chamber === 'House');
  const raised = mem.reduce((a, m) => a + (m.money?.rec || 0), 0), trades = mem.reduce((a, m) => a + (m.tradeN || 0), 0);
  const ind: Record<string, number> = {};
  mem.forEach((m) => (m.industries || []).forEach((r: any[]) => { if (!/^(Other|Retired|Not employed|Politicians|Party)/.test(r[0])) ind[r[0]] = (ind[r[0]] || 0) + r[1] + (r[2] || 0); }));
  const topInd = Object.entries(ind).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const pcnt: Record<string, number> = {}; mem.forEach((m) => { pcnt[m.party] = (pcnt[m.party] || 0) + 1; });
  const races = env.races ? env.races.filter((r) => r.st === st) : null;
  const past = H ? H.people.filter((p: any) => p.ls === st && !env.byId[p.id]).length : null;
  return <>
    <PNav title={name} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">State delegation</span><h1>{name}</h1><div className="psub">{sen.length} senators · {hou.length} House member{hou.length === 1 ? '' : 's'} · {Object.entries(pcnt).map(([p, n]) => `${n} ${p}`).join(', ')}</div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Raised for 2026" val={M(raised)} sub="by the delegation" hot={false} /><Glance label="Stock trades" val={ord(trades)} sub="since Jan 2025" hot={false} /><Glance label="On the ballot" val={races ? String(races.length) : '—'} sub="races Nov 3" hot={false} /></div>
      <section className="sec"><div className="sh"><h2>Senators</h2></div><div className="group">{sen.map((m) => <PlRow key={m.id} m={m} right={M(m.money?.rec || 0)} />)}</div></section>
      <section className="sec"><div className="sh"><h2>House members</h2></div><div className="group">{hou.map((m) => <PlRow key={m.id} m={m} right={M(m.money?.rec || 0)} />)}</div>{hou.length > 1 && <div className="cap">Tap a district number on a member&apos;s profile to see who held that seat before.</div>}</section>
      {topInd.length > 0 && <section className="sec"><div className="sh"><h2>Who funds this delegation</h2></div><div className="group pad"><HBars rows={topInd} fmt={M} /></div><div className="cap">2025–26 gifts from employees of each industry and its PACs, to all of {name}&apos;s members combined.</div></section>}
      {races && races.length > 0 && <section className="sec"><div className="sh"><h2>2026 races</h2><button data-go="elections">All races</button></div><div className="group">{races.map((r) => <RaceRow key={r.id} r={r} byId={env.byId} />)}</div></section>}
      <section className="sec"><div className="group">{hou.filter((m) => !m.delegate).map((m) => <button key={m.id} className="row plain" data-dist={`${st}-${+m.district! || 0}`} style={{ gridTemplateColumns: '1fr auto' }}><span>{st}-{+m.district! || 'At-large'}: who has held this seat</span><Chev /></button>)}{past != null && <button className="row plain" data-histstate={st} style={{ gridTemplateColumns: '1fr auto' }}><span>{ord(past)} former members from {name}</span><Chev /></button>}</div></section>
      <div className="note">From the congress-legislators project, FEC filings, House and Senate stock trade reports, and state election offices.</div>
    </div></>;
}

export function DistrictPage({ k, env }: { k: string; env: Env4 }) {
  const { H } = useHP();
  const [lim, setLim] = useState(60);
  if (!H) return <Loading what="district history" onBack={env.onBack} />;
  const [st, dn] = k.split('-'); const d = +dn;
  const cur = env.list.find((m) => m.chamber === 'House' && m.state === st && (+m.district! || 0) === d);
  const holders: [any, number, number, string][] = [];
  H.people.forEach((p: any) => (p.t || []).forEach((t: any[]) => { if (t[0] === 'H' && t[3] === st && (+t[4] || 0) === d) holders.push([p, t[1], t[2], t[5]]); }));
  holders.sort((a, b) => b[1] - a[1]);
  const seen = new Set<string>(); const list = holders.filter((h) => { const key = h[0].id + h[1]; if (seen.has(key)) return false; seen.add(key); return true; });
  const race = env.races?.find((r) => r.id === `H-${st}-${String(d).padStart(2, '0')}`);
  const nm = `${ST[st]} ${d === 0 ? 'at-large' : 'District ' + d}`;
  return <>
    <PNav title={`${st}-${d || 'AL'}`} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">U.S. House seat</span><h1>{nm}</h1><div className="psub">{list.length} people have held this seat{list.length ? ' since ' + list[list.length - 1][1] : ''}</div></div></section>
    <div className="wrap">
      {cur && <Sec title="Represented now by"><div className="group"><PlRow m={cur} sub={`${partyLine(cur)} · since ${cur.since}`} /></div></Sec>}
      {race && <Sec title="2026 race"><div className="group"><RaceRow r={race} byId={env.byId} /></div></Sec>}
      <Sec title="Everyone who has held this seat" cap={<div className="cap">District numbers are reused when lines are redrawn after each census, so a seat&apos;s area has changed over time.</div>}>
        <div className="group">{list.slice(0, lim).map(([p, a, b, party], i) => { const m = env.byId[p.id]; return <button key={i} className="row plain" {...(m ? { 'data-p': p.id } : { 'data-hp': p.id })} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{party || ''}</span></span><span className="val">{a}–{b >= 2026 ? 'now' : b}</span><Chev /></button>; })}{!list.length && <div className="empty">No records for this seat.</div>}</div>
        {list.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}</Sec>
      <div className="note">From the congress-legislators project and Voteview.</div>
    </div></>;
}
