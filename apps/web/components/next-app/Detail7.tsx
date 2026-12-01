// Caucuses and federal judges (ports of extras.js caucusesScreen, caucusPage, judgesScreen, judgePage).
import { useEffect, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { dbAll } from '../../lib/next-app/db';
import { fmtISO } from '../../lib/next-app/format';
import { pct } from '../../lib/next-app/member';
import { Env, Loading, NotFound } from './Detail';
import { PlRow } from './Detail4';
import { Glance } from './Member';
import { Chev, HBars } from './MemberTabs';
import { useLoaded } from './NextApp';
import { PNav } from './Rankings';

type Cau = { id: string; name: string; members: string[]; cohesion?: number; splits?: number };
const useCaucuses = () => {
  const rows = useLoaded<{ data: Cau }>('caucuses?select=data');
  return rows ? rows.map((r) => r.data).sort((a, b) => b.members.length - a.members.length) : null;
};

export function CaucusesPage({ env }: { env: Env }) {
  const c = useCaucuses();
  return <>
    <PNav title="Caucuses" onBack={env.onBack} />
    <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>
      <div className="lbanner bg-house pghero"><h1>Caucuses</h1><span>Groups of members who organize around shared views. Membership is self-reported by each caucus.</span></div>
      {c ? <div className="group">{c.map((cc) => <button key={cc.id} className="row plain" data-caucus={cc.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{cc.name}</span><br /><span className="s">{cc.members.length} members{cc.cohesion ? ` · vote together ${Math.round(cc.cohesion * 100)}% of the time` : ''}</span></span><span /><Chev /></button>)}</div> : <div className="calm">Loading…</div>}
    </div></>;
}

export function CaucusPage({ id, env }: { id: string; env: Env }) {
  const c = useCaucuses();
  if (!c) return <Loading what="the caucus" onBack={env.onBack} />;
  const cc = c.find((x) => x.id === id); if (!cc) return <NotFound onBack={env.onBack} />;
  const mem = cc.members.map((b) => env.byId[b]).filter(Boolean).sort((a, b) => a.last.localeCompare(b.last));
  const pcn: Record<string, number> = {}; mem.forEach((m) => { pcn[m.party] = (pcn[m.party] || 0) + 1; });
  const v = mem.map((m) => m.money?.rec).filter((x) => x != null) as number[];
  const avg = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  return <>
    <PNav title={cc.name} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">Caucus</span><h1 style={{ fontSize: cc.name.length > 34 ? 24 : 30 }}>{cc.name}</h1><div className="psub">{mem.length} members · {Object.entries(pcn).map(([p, n]) => `${n} ${p}`).join(', ')}</div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Vote together" val={cc.cohesion ? pct(cc.cohesion, 0) : '—'} sub="on recorded votes" hot={false} /><Glance label="Split votes" val={String(cc.splits ?? '—')} sub="where 20%+ broke away" hot={false} /><Glance label="Avg raised" val={M(avg)} sub="for 2026" hot={false} /></div>
      <section className="sec"><div className="sh"><h2>Members</h2></div><div className="group">{mem.map((m) => <PlRow key={m.id} m={m} />)}</div></section>
      <div className="note">Membership from the caucus's published member list (via Wikipedia); voting from Voteview, 119th Congress. "Vote together" is how often members voted with the caucus majority.</div>
    </div></>;
}

type J = { id: string; name: string; court: string; pres: string; party: string; conf?: string; active?: boolean; senior?: boolean };
export function JudgesPage({ env }: { env: Env }) {
  const [f, setF] = useState('serving'), [q, setQ] = useState(''), [lim, setLim] = useState(60);
  const [all, setAll] = useState<J[] | null>(null);
  useEffect(() => { let live = true; dbAll<J>('judges?select=id,name,court,pres,party,conf,active,senior&order=conf.desc').then((r: J[]) => live && setAll(r)).catch(() => live && setAll([])); return () => { live = false; }; }, []);
  const ql = q.trim().toLowerCase();
  const list = (all || []).filter((j) => f === 'all' || (f === 'serving' && j.active && !j.senior) || (f === 'senior' && j.senior) || (f === 'former' && !j.active)).filter((j) => !ql || (j.name + ' ' + j.court + ' ' + j.pres).toLowerCase().includes(ql));
  const byPres: Record<string, number> = {}; list.forEach((j) => { byPres[j.pres] = (byPres[j.pres] || 0) + 1; });
  const topP = Object.entries(byPres).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return <>
    <PNav title="Federal judges" onBack={env.onBack} />
    <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>
      <div className="lbanner bg-court pghero"><h1>Federal judges</h1><span>Every judge appointed to a federal court for life since 1789: who appointed them, how the Senate voted, and their careers.</span></div>
      <div className="sfield"><input id="jq" className="search" type="search" placeholder="Search a judge, court or president" value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} aria-label="Search judges" /></div>
      <div className="seg" style={{ marginTop: 10 }}>{[['serving', 'Serving'], ['senior', 'Senior status'], ['former', 'Former'], ['all', 'All']].map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => { setF(k); setLim(60); }}>{l}</button>)}</div>
      {all ? <>
        {topP.length > 0 && <section className="sec"><div className="sh"><h2>Appointed by</h2><span className="cap" style={{ padding: 0 }}>{ord(list.length)} judges</span></div><div className="group pad"><HBars rows={topP} fmt={(v: number) => ord(v)} /></div></section>}
        <section className="sec"><div className="group">{list.slice(0, lim).map((j) => <button key={j.id} className="row plain" data-judge={j.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{j.name}</span><br /><span className="s">{j.court}</span></span><span className="val"><small>{j.pres.split(' ').slice(-1)[0]} · {(j.conf || '').slice(0, 4)}</small></span><Chev /></button>)}{!list.length && <div className="empty">No judges match.</div>}</div>
          {list.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}</section></> : <div className="calm">Loading judges…</div>}
    </div></>;
}

export function JudgePage({ id, env }: { id: string; env: Env }) {
  const rows = useLoaded<{ data: any }>('judges?select=data&id=eq.' + encodeURIComponent(id));
  if (!rows) return <Loading what="the judge" onBack={env.onBack} />;
  const j = rows[0]?.data; if (!j) return <NotFound onBack={env.onBack} />;
  const last = j.apps.at(-1);
  const vote = (a: any) => a.vote && a.vote.trim() ? a.vote.trim().replace('/', '–') : null;
  return <>
    <PNav title={j.n} onBack={env.onBack} />
    <section className="phero p-N bg-court"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">{last.title || 'Judge'}</span><h1 style={{ fontSize: j.n.length > 30 ? 26 : 30 }}>{j.n}</h1><div className="psub">{last.court}</div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Appointed by" val={last.pres.split(' ').slice(-1)[0]} sub={last.party} hot={false} /><Glance label="Senate vote" val={vote(last) || 'Voice vote'} sub={last.vtype || ''} hot={false} /><Glance label="Confirmed" val={last.conf ? last.conf.slice(0, 4) : '—'} sub={last.end ? 'served until ' + last.end.slice(0, 4) : last.senior ? 'now senior status' : 'serving'} hot={false} /></div>
      <section className="sec"><div className="sh"><h2>Appointments</h2></div><div className="group">{j.apps.map((a: any, i: number) => <div key={i} className="row plain" style={{ gridTemplateColumns: '1fr', cursor: 'default' }}><span><span className="t">{a.title}, {a.court}</span><br /><span className="s">Nominated by {a.pres} ({a.party}){a.conf ? ' · confirmed ' + fmtISO(a.conf) : ''}{vote(a) ? ' · ' + vote(a) : ''}{a.aba ? ' · ABA rating: ' + a.aba : ''}{a.end ? ' · ' + (a.endwhy || 'left') + ' ' + a.end.slice(0, 4) : ''}</span></span></div>)}</div></section>
      {j.edu.length > 0 && <section className="sec"><div className="sh"><h2>Education</h2></div><div className="group">{j.edu.map((e: any, i: number) => <div key={i} className="row kv"><span className="k">{e[0]}</span><span className="v">{e[1]} {e[2]}</span></div>)}</div></section>}
      {j.career && <section className="sec"><div className="sh"><h2>Career before the bench</h2></div><div className="group pad"><p style={{ margin: 0 }}>{j.career}</p></div></section>}
      <div className="note">From the Federal Judicial Center's biographical directory of Article III judges.</div>
    </div></>;
}
