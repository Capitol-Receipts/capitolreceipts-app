// White House, Cabinet and Supreme Court (port of leaders.js).
import { useState, type ReactNode } from 'react';
import { ord } from '../../lib/next-app/elections';
import { fmtISO } from '../../lib/next-app/format';
import { initialsOf } from '../../lib/next-app/hist';
import { Env, initialsFace, useHP } from './Detail';
import { Chev } from './MemberTabs';
import { Shell } from './Detail9';

const ageOf = (b?: string) => { if (!b) return null; const y = +String(b).slice(0, 4); return 2026 - y - ((b.length > 4 && b.slice(5) > '10-11') ? 1 : 0); };
const yrsSince = (d?: string) => d ? Math.max(0, Math.floor((+new Date('2026-10-11') - +new Date(d)) / 31557600000)) : 0;
const Card = ({ face, kick, name, sub, attr }: { face: ReactNode; kick: string; name: string; sub: ReactNode; attr?: Record<string, string> }) => attr
  ? <button className="lcard" {...attr}>{face}<span className="lcb"><span className="lck">{kick}</span><b>{name}</b><span className="lcs">{sub}</span></span><Chev /></button>
  : <div className="lcard">{face}<span className="lcb"><span className="lck">{kick}</span><b>{name}</b><span className="lcs">{sub}</span></span></div>;
const Ini = ({ n, s = 48, cls = 'nomf' }: { n: string; s?: number; cls?: string }) => initialsFace(initialsOf(n), cls, s);

function WhiteHouse({ L }: { L: any }) {
  const P = L.pres, V = L.vp, cos = L.cab.find((c: any[]) => c[0] === 'White House Chief of Staff');
  const big = (x: any, kick: string, sub: string) => <button className="lmain" data-hp={x.id}>{initialsFace(initialsOf(x.n), 'ring-R', 76)}<span><span className="lck">{kick}</span><b>{x.n}</b><span className="lcs">{sub}</span></span></button>;
  return <>
    <section className="sec"><div className="lbig p-R">
      {big(P, 'President', `${P.party} · in office ${P.terms.map((t: number[]) => `${t[0]}–${t[1] > 2026 ? 'now' : t[1]}`).join(' and ')}${P.b ? ` · age ${ageOf(P.b)}` : ''}`)}
      {big(V, 'Vice President', `${V.party} · since ${fmtISO(V.since)}${V.b ? ` · age ${ageOf(V.b)}` : ''}`)}
    </div></section>
    {cos && <section className="sec"><div className="sh"><h2>Inner circle</h2></div><div className="group"><Card face={<Ini n={cos[3].n} s={44} />} kick="White House Chief of Staff" name={cos[3].n} sub={`Since ${fmtISO(cos[3].since)} · appointed, no Senate vote`} /></div></section>}
    <section className="sec"><div className="sh"><h2>The Cabinet at a glance</h2><button data-lmode="cabinet">See all</button></div>
      <div className="tiles" style={{ borderRadius: 16, overflow: 'hidden' }}><div><b>{L.cab.filter((c: any[]) => c[2] === 'dept').length}</b><span>department heads</span></div><div><b>{L.cab.filter((c: any[]) => c[2] === 'level').length}</b><span>cabinet-level officials</span></div>
        <div><b>{L.cab.filter((c: any[]) => c[3].since >= '2026-01-01').length}</b><span>replaced in 2026</span></div><div><b>{(() => { const v = L.cab.filter((c: any[]) => c[3].y != null); return v.length ? Math.round(v.reduce((a: number, c: any[]) => a + c[3].y, 0) / v.length) : '—'; })()}</b><span>average yes votes to confirm</span></div></div></section>
    <section className="sec"><div className="group"><button className="row plain" data-go="hist:exec" style={{ gridTemplateColumns: '1fr auto' }}><span>Past presidents and vice presidents</span><Chev /></button></div></section>
  </>;
}
function Cabinet({ L }: { L: any }) {
  const row = (c: any[]) => { const [pos, dept, , h] = c; return <Card key={pos + h.n} attr={h.nid ? { 'data-n': String(h.nid) } : undefined} face={<Ini n={h.n} />} kick={dept} name={h.n}
    sub={<>{String(pos).replace(/^Representative of the United States of America to the United Nations.*/, 'Ambassador to the United Nations')}<br />{h.y != null ? `Confirmed ${h.y}–${h.nn} · ` : ''}since {fmtISO(h.since)}{h.since >= '2026-01-01' ? <> <em className="newtag">New</em></> : null}</>} />; };
  return <>
    <section className="sec"><div className="sh"><h2>Department heads</h2><span className="cap" style={{ padding: 0 }}>In line of succession</span></div><div className="group">{L.cab.filter((c: any[]) => c[2] === 'dept').map(row)}</div></section>
    <section className="sec"><div className="sh"><h2>Cabinet-level officials</h2></div><div className="group">{L.cab.filter((c: any[]) => c[2] === 'level').map(row)}</div>
      <div className="cap">Current holders based on the latest Senate confirmation vote for each office. Acting officials who were never confirmed aren't listed.</div></section>
  </>;
}
function Court({ L }: { L: any }) {
  const C: any[] = L.court, rep = C.filter((c) => c.bp === 'Republican').length, dem = C.filter((c) => c.bp === 'Democratic').length;
  const ages = C.map((c) => ageOf(c.b)).filter(Boolean) as number[];
  const longest = [...C].sort((a, b) => a.since.localeCompare(b.since))[0];
  return <>
    <section className="sec"><div className="sh"><h2>Who appointed them</h2></div><div className="group pad">
      <div className="bench">{C.map((c) => <button key={c.jid} data-ha={c.jid} className={'seat ' + (c.bp === 'Republican' ? 'sr' : 'sd')} title={c.n}><b>{c.last}</b><span>{(c.by || '').split(' ').pop()}</span></button>)}</div>
      <div className="mini-legend" style={{ marginTop: 12 }}><span><i style={{ background: 'var(--R)' }} />{rep} by Republican presidents</span><span><i style={{ background: 'var(--D)' }} />{dem} by Democratic presidents</span></div></div></section>
    <div className="tiles" style={{ borderRadius: 16, overflow: 'hidden', marginTop: 12 }}><div><b>{Math.round(ages.reduce((a, b) => a + b, 0) / ages.length)}</b><span>average age</span></div><div><b>{yrsSince(longest.since)} yrs</b><span>longest serving: {longest.last}</span></div></div>
    <section className="sec"><div className="sh"><h2>The justices</h2></div><div className="group">{C.map((c) => { const v = /\d+\/\d+/.test(c.v) ? c.v.replace('/', '–') : c.v || '—';
      return <Card key={c.jid} attr={{ 'data-ha': c.jid }} face={<Ini n={c.n} cls={'ring-' + (c.bp === 'Republican' ? 'R' : 'D')} />} kick={c.t === 'Chief Justice' ? 'Chief Justice' : 'Associate Justice'} name={c.n}
        sub={<>Appointed by {c.by} · confirmed {v}<br />On the Court since {c.since.slice(0, 4)} ({yrsSince(c.since)} yrs){c.b ? ` · age ${ageOf(c.b)}` : ''}{c.edu?.length ? ` · ${c.edu[c.edu.length - 1][0].replace(/ School of Law| Law School/, ' Law')}` : ''}</>} />; })}</div>
      <div className="cap">From the Federal Judicial Center. Tap a justice for education, career before the bench and the Senate vote.</div></section>
  </>;
}
export function LeadersPage({ mode, env }: { mode: string; env: Env }) {
  const { G } = useHP();
  const [m, setM] = useState(mode);
  const L = G?.leaders;
  const title = m === 'cabinet' ? 'The Cabinet' : m === 'court' ? 'The Supreme Court' : 'Who runs the White House';
  return <Shell title={title} bg={m === 'court' ? 'bg-court' : m === 'cabinet' ? 'bg-capitol' : 'bg-white'} env={env} sub={m === 'court' ? 'Nine justices, appointed for life' : m === 'cabinet' ? 'Heads of the 15 executive departments plus cabinet-level officials' : L ? `${L.pres.party} administration since ${fmtISO(L.pres.since)}` : ''}>
    <div className="scopes" style={{ margin: '0 0 8px' }} onClick={(e) => { const b = (e.target as HTMLElement).closest('[data-lmode]') as HTMLElement | null; if (b) { e.stopPropagation(); setM(b.dataset.lmode!); } }}>{[['wh', 'White House'], ['cabinet', 'Cabinet'], ['court', 'Supreme Court']].map(([k, l]) => <button key={k} data-lmode={k} aria-pressed={k === m}>{l}</button>)}</div>
    {!L ? <div className="calm">Loading…</div> : m === 'wh' ? <WhiteHouse L={L} /> : m === 'cabinet' ? <Cabinet L={L} /> : <Court L={L} />}
  </Shell>;
}
