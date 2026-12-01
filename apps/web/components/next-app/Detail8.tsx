// A roll-call vote and a member's votes this Congress (ports of votes.js votePage and memberVotesPage).
import { useEffect, useState } from 'react';
import { ord } from '../../lib/next-app/elections';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO } from '../../lib/next-app/format';
import { billName } from '../../lib/next-app/member';
import { store } from '../../lib/next-app/store';
import { Env, Loading, NotFound, loadCV, useHP } from './Detail';
import { Glance } from './Member';
import { Chev } from './MemberTabs';
import { PNav } from './Rankings';

const VWORD: Record<string, string> = { Y: 'Yes', N: 'No', P: 'Present', '.': 'Didn’t vote' };
const VPARTY: Record<string, string> = { D: 'Democrats', R: 'Republicans', I: 'Independents', O: 'Other parties' };
const ordn = (n: number) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const billCodeToKey = (c: string, code: string) => { const m = (code || '').match(/^([A-Z]+?)(\d+)$/); return m ? `${c}-${m[1].toLowerCase()}-${+m[2]}` : null; };

export function VotePage({ k, env }: { k: string; env: Env }) {
  const [c, ch, roll] = k.split('-');
  const { H } = useHP();
  const [d, setD] = useState<any>(null);
  const [filt, setFilt] = useState('all');
  useEffect(() => { let live = true; dbGet<any>(`rpc/vote_slice?cid=${encodeURIComponent(c + '-' + ch)}&roll=${+roll}`).then((r) => live && setD(r && r.rc && r.rc[1] ? r : 'missing')).catch(() => live && setD('error')); return () => { live = false; }; }, [c, ch, roll]);
  if (!d) return <Loading what="the vote" onBack={env.onBack} />;
  if (d === 'missing') return <NotFound onBack={env.onBack} />;
  if (d === 'error') return <><PNav title="Vote" onBack={env.onBack} /><div className="wrap"><div className="empty">Couldn’t load this vote.</div></div></>;
  const [rn, date, bill, q, res, , , desc] = d.rc[1];
  const by: Record<string, Record<string, number[]>> = {}; const counts: Record<string, number> = { Y: 0, N: 0, P: 0, '.': 0 };
  d.m.forEach((m: any[], i: number) => { const v = d.v[i]; if (!v) return; counts[v]++; (by[m[2]] = by[m[2]] || { Y: [], N: [], P: [], '.': [] })[v].push(i); });
  const home = store.get('home', '') as string, dist = store.get('dist', []) as number[];
  const mine = home ? env.list.filter((m) => m.state === home && (m.chamber === 'Senate' || !dist.length || dist.includes(+m.district! || 0))).map((m) => m.id) : [];
  const bk = bill && !/^PN/.test(bill) ? billCodeToKey(c, bill) : null;
  const parties = Object.keys(by).sort((a, b) => ({ D: 0, R: 1, I: 2, O: 3 } as any)[a] - ({ D: 0, R: 1, I: 2, O: 3 } as any)[b]);
  const row = (i: number) => {
    const m = d.m[i], v = d.v[i], cur = env.byId[m[0]], hp = H && (H.HP[m[0]] || (H as any).current?.[m[0]]);
    const attr = cur ? { 'data-p': m[0] } : hp ? { 'data-hp': m[0] } : {};
    const isMine = mine.includes(m[0]);
    return <button key={i} className={'row plain vrow ' + (isMine ? 'mine' : '')} {...attr} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{m[1]}{isMine && <> <em className="yourrep">your rep</em></>}</span><br /><span className="s">{m[3]}{ch === 'H' && m[4] ? '-' + m[4] : ''}</span></span><span className={'cast ' + (v === 'Y' ? 'Yes' : v === 'N' ? 'No' : '')}>{VWORD[v]}</span>{Object.keys(attr).length ? <Chev /> : <span />}</button>;
  };
  const myRows = d.m.map((_: any, i: number) => i).filter((i: number) => mine.includes(d.m[i][0]));
  const title = desc || q || 'Recorded vote';
  return <>
    <PNav title={(ch === 'H' ? 'House' : 'Senate') + ' vote ' + rn} onBack={env.onBack} />
    <section className="phero p-N bg-capitol"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">{ch === 'H' ? 'House' : 'Senate'} roll call {rn} · {ordn(+c)} Congress</span><h1 style={{ fontSize: title.length > 90 ? 22 : 28 }}>{title}</h1><div className="psub">{[q, res].filter(Boolean).join(' · ')} · {fmtISO(date)}</div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Yes" val={ord(counts.Y)} sub="votes" hot={false} /><Glance label="No" val={ord(counts.N)} sub="votes" hot={false} /><Glance label="Didn’t vote" val={ord(counts['.'] + counts.P)} sub={counts.P ? `${counts.P} present` : 'absent or not voting'} hot={false} /></div>
      {bk && <section className="sec"><div className="group"><button className="row plain" data-billkey={bk} style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">{billName(bill)}</span><br /><span className="s">See the bill</span></span><Chev /></button></div></section>}
      {myRows.length > 0 && <section className="sec"><div className="sh"><h2>Your reps</h2></div><div className="group">{myRows.map(row)}</div></section>}
      <section className="sec"><div className="sh"><h2>By party</h2></div><div className="group pad">{parties.map((p) => { const b = by[p]; const t = b.Y.length + b.N.length + b.P.length + b['.'].length || 1; return <div className="vbar" key={p}><span className="mn">{VPARTY[p]}</span><span className="vt"><span className="vy" style={{ width: (b.Y.length / t * 100).toFixed(1) + '%' }} /><span className="vn" style={{ width: (b.N.length / t * 100).toFixed(1) + '%' }} /></span><b>{b.Y.length}–{b.N.length}</b></div>; })}</div>
        <div className="cap"><span className="key vy" /> Yes <span className="key vn" /> No. The rest didn’t vote or voted present.</div></section>
      <section className="sec"><div className="sh"><h2>Every member's vote</h2></div>
        <div className="seg">{[['all', 'All'], ['Y', 'Yes'], ['N', 'No'], ['.', 'Didn’t vote']].map(([kk, l]) => <button key={kk} aria-pressed={filt === kk} onClick={() => setFilt(kk)}>{l}</button>)}</div>
        {parties.map((p) => { const b = by[p]; const ids = filt === 'all' ? [...b.Y, ...b.N, ...b.P, ...b['.']] : filt === '.' ? [...b.P, ...b['.']] : b[filt]; if (!ids.length) return null; return <div key={p}><div className="yrvh">{VPARTY[p]} · {ids.length}</div><div className="group">{ids.map(row)}</div></div>; })}
      </section>
      <div className="note">From Voteview (UCLA), which compiles every recorded vote in the House and Senate since 1789.</div>
    </div></>;
}

export function MemberVotesPage({ id, env }: { id: string; env: Env }) {
  const m = env.byId[id];
  const [d, setD] = useState<any>(null), [q, setQ] = useState(''), [lim, setLim] = useState(60);
  const vid = m ? `119-${m.chamber === 'Senate' ? 'S' : 'H'}` : '';
  useEffect(() => { if (vid) loadCV(vid).then(setD); }, [vid]);
  if (!m) return <NotFound onBack={env.onBack} />;
  if (!d || typeof d !== 'object') return <Loading what="their votes" onBack={env.onBack} />;
  const i = d.m.findIndex((x: any[]) => x[0] === id);
  if (i < 0) return <><PNav title={m.name} onBack={env.onBack} /><div className="wrap"><div className="empty">No recorded votes found.</div></div></>;
  const ql = q.toLowerCase();
  const rows = (d.rc as any[][]).map((r, ri) => [r, ri] as [any[], number]).reverse().filter(([r]) => !ql || (r[7] + ' ' + r[2] + ' ' + r[3]).toLowerCase().includes(ql));
  const v: string = d.v[i];
  const cnt: Record<string, number> = { Y: 0, N: 0, P: 0, '.': 0 }; for (const ch of v) cnt[ch]++;
  return <>
    <PNav title={m.name} onBack={env.onBack} />
    <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>
      <div className="lbanner bg-house pghero"><h1>{m.name}'s votes</h1><span>Every recorded {m.chamber} vote in the 119th Congress (2025–26), newest first.</span></div>
      <div className="glance"><Glance label="Yes" val={ord(cnt.Y)} sub="votes" hot={false} /><Glance label="No" val={ord(cnt.N)} sub="votes" hot={false} /><Glance label="Missed" val={ord(cnt['.'] + cnt.P)} sub={`of ${ord(v.length)}`} hot={false} /></div>
      <div className="sfield" style={{ marginTop: 14 }}><input id="mvq" className="search" type="search" placeholder="Search votes by topic or bill" value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} aria-label="Search votes" /></div>
      <section className="sec"><div className="group">{rows.slice(0, lim).map(([r, ri]) => <button key={ri} className="row plain" data-vote={`119-${vid.slice(-1)}-${r[0]}`} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t clamp">{r[7] || r[3]}</span><span className="s">{fmtISO(r[1])} · {[r[2] && !/^PN/.test(r[2]) ? billName(r[2]) : '', r[3]].filter(Boolean).join(' · ')}</span></span><span className={'cast ' + (v[ri] === 'Y' ? 'Yes' : v[ri] === 'N' ? 'No' : '')}>{VWORD[v[ri]]}</span><Chev /></button>)}{!rows.length && <div className="empty">No votes match.</div>}</div>
        {rows.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}</section>
    </div></>;
}
