// Past member, past appointee and nominee profiles (ports of hist.js pastProfile/appProfile and core.js nomProfile).
import { ReactNode, useEffect, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { ST, fmtISO } from '../../lib/next-app/format';
import { ROLE_SHORT, loadNoms, yrsTxt } from '../../lib/next-app/hist';
import { pct } from '../../lib/next-app/member';
import { Env, Loading, NotFound, initialsFace, useFull, useHP } from './Detail';
import { Glance } from './Member';
import { CareerTab, Chev, HBars, Sec } from './MemberTabs';
import { PNav } from './Rankings';

const ROLE: Record<string, string> = { H: 'U.S. Representative', S: 'U.S. Senator', P: 'President', V: 'Vice President' };
const Bio = ({ x, title }: { x?: string; title?: string }) => x ? <Sec title="Background"><div className="group pad"><p className="bio">{x}</p>{title ? <a className="s" style={{ fontSize: 13 }} href={`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`} target="_blank" rel="noopener">From Wikipedia · read more</a> : null}</div></Sec> : null;
const A = ({ href, children }: { href: string; children: ReactNode }) => <a className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={href} target="_blank" rel="noopener"><span>{children}</span><Chev /></a>;
const PKV = (PK: string[], row: any[], k: string) => row[PK.indexOf(k)] || '';
const PBar = ({ lbl, a }: { lbl: string; a?: number[] | null }) => a && a[0] + a[1] ? <div className="pbar"><span>{lbl}</span><span className="bar"><span style={{ width: `${a[0] / (a[0] + a[1]) * 100}%`, background: 'var(--yes)' }} /><span style={{ width: `${a[1] / (a[0] + a[1]) * 100}%`, background: 'var(--no)' }} /></span><span className="num">{a[0]}–{a[1]}</span></div> : null;

export function PastPage({ id, env }: { id: string; env: Env }) {
  const { H } = useHP();
  const p = H ? (H.HP[id] || H.current[id]) : null;
  const ready = useFull(H && H.HP[id] ? 'people' : 'careers', id, p);
  if (!H) return <Loading what="this profile" onBack={env.onBack} />;
  if (!p) return <NotFound onBack={env.onBack} />;
  const last = p.t[p.t.length - 1] || [];
  const sub = [ROLE[last[0]], last[3] ? (ST[last[3]] || last[3]) : null, last[5]].filter(Boolean).join(' · ');
  const born = p.b ? (p.b.length > 4 ? fmtISO(p.b) : p.b) + (p.dd ? ` – ${p.dd}` : '') : p.dd ? `Died ${p.dd}` : null;
  const cur = (last[2] || 0) > 2026;
  const role = ROLE_SHORT[last[0]] === 'Rep.' ? 'representative' : ROLE_SHORT[last[0]] === 'Sen.' ? 'senator' : (ROLE[last[0]] || '').toLowerCase();
  const noCong = !p.chambers.length;
  const ex = (p.t as any[][]).filter((t) => t[0] === 'P' || t[0] === 'V');
  const exYrs = ex.reduce((a, t) => a + Math.min(t[2], 2026) - t[1], 0);
  const age = p.b ? (p.dd ? p.dd - +String(p.b).slice(0, 4) : 2026 - +String(p.b).slice(0, 4)) : '—';
  return <>
    <PNav title={p.n} onBack={env.onBack} />
    <section className={`phero p-${p.pc} ${p.isExec ? 'bg-white' : 'bg-old'}`}><div className="in">{initialsFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc, 92)}<h1>{p.n}</h1><div className="psub">{sub}</div>
      <div className="pchips"><span>{cur ? 'Current' : 'Former'} {role}</span>{p.firstY ? <span>Served {yrsTxt(p.firstY, p.lastY)}</span> : null}{born ? <span>{born}</span> : null}</div></div></section>
    <div className="wrap">
      <div className="glance">
        {noCong ? <><Glance label={ex.some((t) => t[0] === 'P') ? 'Years as president' : 'Years as VP'} val={String(exYrs || '<1')} sub={ex.map((t) => t[1]).join(', ')} hot={false} /><Glance label="Age" val={String(age)} sub={p.dd ? 'at death' : 'today'} hot={false} /><Glance label="Raised" val={p.raisedAll ? M(p.raisedAll) : '—'} sub={p.fec ? `since ${p.fec[0][0] - 1}` : 'no FEC records'} hot={false} /></>
          : <><Glance label="Years in Congress" val={String(p.years || '—')} sub={p.chambers.map((c: string) => c === 'S' ? 'Senate' : 'House').join(' & ') || 'Executive'} hot={false} /><Glance label="Votes missed" val={p.missRate == null ? '—' : pct(p.missRate, 1)} sub={p.elig ? `of ${ord(p.elig)}` : 'no roll calls'} hot={false} />{p.laws != null ? <Glance label="Bills became law" val={String(p.laws)} sub={`of ${ord(p.billsN)} written`} hot={false} /> : <Glance label="Raised" val={p.raisedAll ? M(p.raisedAll) : '—'} sub={p.fec ? `since ${p.fec[0][0] - 1}` : 'before FEC records'} hot={false} />}</>}
      </div>
      <Bio x={p.wx} title={p.w} />
      {ready ? <CareerTab p={p} /> : <div className="calm">Loading their full career history…</div>}
      <div className="note">From the official congressional biography, Voteview roll calls, FEC, GovInfo, the House Clerk, Wikidata and Wikipedia.</div>
    </div></>;
}

export function AppPage({ id, env }: { id: string; env: Env }) {
  const { H } = useHP();
  const a = H?.HA[id];
  const ready = useFull('appointees', id, a);
  if (!H) return <Loading what="this profile" onBack={env.onBack} />;
  if (!a) return <NotFound onBack={env.onBack} />;
  if (!ready) return <Loading what="this profile" onBack={env.onBack} />;
  const PK = H.PK;
  const v = a.vote, jp = a.pos?.[a.pos.length - 1];
  const jvRaw = jp ? PKV(PK, jp, 'v') : '';
  const jv = jp && /\d+\/\d+/.test(jvRaw) ? jvRaw.replace('/', '–') : null;
  const gv = v ? `${v.y}–${v.nn}` : jv || (jp ? jvRaw || 'Voice vote' : '—');
  const by = a.by || (a.party?.length ? a.party.join(', ') : null);
  return <>
    <PNav title={a.n} onBack={env.onBack} />
    <section className={`phero p-N ${a.k === 'Judge' ? 'bg-court' : a.cat === 'Cabinet & top officials' ? 'bg-white' : 'bg-court2'}`}><div className="in">{initialsFace(a.initials, 'nomf', 92)}<h1>{a.n}</h1><div className="psub">{a.ttl || ''}</div>
      <div className="pchips"><span>{a.cat}</span>{a.fy ? <span>{yrsTxt(a.fy, a.ly)}</span> : null}{a.b ? <span>Born {a.b}{a.bp ? ' · ' + a.bp : ''}</span> : null}</div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Senate vote" val={gv} sub={v ? (v.y > v.nn ? 'confirmed' : 'rejected') : 'to confirm'} hot={!!a.rejected} />{a.k === 'Judge' ? <Glance label="Appointed by" val={by ? by.split(' ').pop() : '—'} sub={jp ? PKV(PK, jp, 'bp') : ''} hot={false} /> : <Glance label="Years" val={a.fy ? (a.ly && a.ly !== a.fy ? `${a.fy}–${String(a.ly).slice(2)}` : String(a.fy)) : '—'} sub={a.party?.length ? a.party[0] : 'in office'} hot={false} />}<Glance label="Filings" val={String(a.oge?.length || 0)} sub="ethics reports" hot={false} /></div>
      {a.desc && !a.wx ? <div className="calm" style={{ marginTop: 14 }}>{a.desc}</div> : null}
      <Bio x={a.wx} title={a.wt} />
      {a.off?.length ? <Sec title="Positions held"><div className="group">{a.off.map((o: any[], i: number) => <div key={i} className="row kv" style={{ gridTemplateColumns: 'auto 1fr' }}><span className="k" style={{ minWidth: 86 }}>{o[1] ? yrsTxt(+o[1].slice(0, 4), o[2] ? +o[2].slice(0, 4) : 2027) : ''}</span><span className="v">{o[0]}{o[3] ? <><br /><span className="s">{o[3]}</span></> : null}</span></div>)}</div></Sec> : null}
      {a.pos?.length ? <Sec title="Federal judgeships"><div className="group">{a.pos.map((r: any[], i: number) => {
        const nd = PKV(PK, r, 'nd'), cd = PKV(PK, r, 'cd'); const days = nd && cd ? Math.round((+new Date(cd) - +new Date(nd)) / 864e5) : null;
        const vv = PKV(PK, r, 'v'); const vote = /\d+\/\d+/.test(vv) ? vv.replace('/', '–') : vv;
        return <div className="item" key={i}><h3>{PKV(PK, r, 't') || 'Judge'}, {PKV(PK, r, 'o')}</h3>
          <p className="s" style={{ color: 'var(--soft)', fontSize: 14 }}>Appointed by {PKV(PK, r, 'by')}{PKV(PK, r, 'bp') ? ` (${PKV(PK, r, 'bp')})` : ''}{PKV(PK, r, 'rec') ? ' · recess appointment' : ''}</p>
          <div className="jk">{nd ? <span>Nominated <em>{fmtISO(nd)}</em></span> : null}{cd ? <span>Confirmed <em>{fmtISO(cd)}{days != null && days >= 0 ? ` · ${days} days later` : ''}</em></span> : null}{vote ? <span>Senate vote <em>{vote}</em></span> : null}{PKV(PK, r, 'aba') ? <span>Bar association rating <em>{PKV(PK, r, 'aba')}</em></span> : null}{PKV(PK, r, 'senior') ? <span>Took senior status <em>{fmtISO(PKV(PK, r, 'senior'))}</em></span> : null}{PKV(PK, r, 'e') ? <span>Service ended <em>{fmtISO(PKV(PK, r, 'e'))}{PKV(PK, r, 'why') ? ` · ${PKV(PK, r, 'why').toLowerCase()}` : ''}</em></span> : null}</div></div>;
      })}</div></Sec> : null}
      {a.sv?.length ? <Sec title="Senate confirmation votes" cap={<div className="cap">Recorded roll-call votes only. Most nominees are approved without one.</div>}><div className="group">{a.sv.map((x: any, i: number) => {
        const R = x.br.R || [0, 0], D = x.br.D || [0, 0], I = x.br.I || [0, 0], O = x.br.O || [0, 0];
        const fits = R[0] + D[0] + I[0] === x.y && R[1] + D[1] + I[1] === x.nn;
        return <div className="item" key={i}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{x.pos}</b><span className={`cast ${x.y > x.nn ? 'Yes' : 'No'}`}>{x.y > x.nn ? 'Confirmed' : 'Rejected'}</span></div>
          <p className="s" style={{ color: 'var(--soft)', fontSize: 14, margin: '4px 0 8px' }}>{fmtISO(x.d)} · {x.y}–{x.nn}</p>
          <div className="pbars"><PBar lbl="Republicans" a={x.br.R} /><PBar lbl="Democrats" a={x.br.D} /><PBar lbl={fits ? 'Independents' : 'Independents & others'} a={fits ? (I[0] + I[1] ? I : null) : [I[0] + O[0], I[1] + O[1]]} /></div></div>;
      })}</div></Sec> : null}
      {a.edu?.length ? <Sec title="Education"><div className="group">{a.edu.map((e: any[], i: number) => <div key={i} className="row kv" style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">{e[0]}</span><br /><span className="s">{e[1] || ''}</span></span><span className="s">{e[2] || ''}</span></div>)}</div></Sec> : null}
      {a.car ? <Sec title="Career before the bench"><div className="group pad"><p className="bio" dangerouslySetInnerHTML={{ __html: String(a.car).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/;\s*/g, '<br>') }} /></div></Sec> : null}
      {a.oge?.length ? <Sec title="Ethics and money filings" aside={<span className="cap" style={{ padding: 0 }}>{a.oge.length}</span>} cap={<div className="cap">From the Office of Government Ethics. Some reports are only released on request.</div>}><div className="group">{a.oge.slice().reverse().slice(0, 12).map((d: any[], i: number) => { const ta = a.ogt[d[2]] || []; const body = <><span style={{ minWidth: 0 }}><span className="t">{d[1]}</span><br /><span className="s">{fmtISO(d[0])} · {ta[0] || ''}{ta[1] ? ', ' + ta[1] : ''}</span></span>{d[3] ? <Chev /> : <span className="s">On request</span>}</>; return d[3] ? <a key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={d[3]} target="_blank" rel="noopener">{body}</a> : <div key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto', cursor: 'default' }}>{body}</div>; })}</div></Sec> : null}
      <Sec title="Go deeper"><div className="group">
        {a.wt ? <A href={`https://en.wikipedia.org/wiki/${encodeURIComponent(a.wt.replace(/ /g, '_'))}`}>Wikipedia</A> : null}
        {a.k === 'Judge' ? <A href="https://www.fjc.gov/history/judges/search/advanced-search">Federal Judicial Center biography</A> : null}
        <A href="https://www.oge.gov/web/OGE.nsf/Officials%20Individual%20Disclosures%20Search%20Collection?OpenForm">Search Office of Government Ethics filings</A></div></Sec>
      <div className="note">From {(a.src || []).map((s: string) => ({ FJC: 'the Federal Judicial Center', Wikidata: 'Wikidata', 'Senate vote': 'Senate roll-call votes', OGE: 'the Office of Government Ethics' } as any)[s] || s).join(', ')}{a.wx ? ' and Wikipedia' : ''}.</div>
    </div></>;
}

export function NomPage({ id, env }: { id: string; env: Env }) {
  const [noms, setNoms] = useState<any[] | null>(null);
  useEffect(() => { let live = true; loadNoms().then((x) => live && setNoms(x)).catch(() => live && setNoms([])); return () => { live = false; }; }, []);
  if (!noms) return <Loading what="this nominee" onBack={env.onBack} />;
  const n = noms.find((x) => x.id === id); if (!n) return <NotFound onBack={env.onBack} />;
  const o = n.oge || {}, tot = (n.y + n.n) || 1;
  n.crossN = (n.cross || []).length;
  const gap = n.y - n.n;
  const short = [`${n.name} was confirmed as ${n.pos} on ${fmtISO(n.d)} by a Senate vote of ${n.y}–${n.n}.`, n.n === 0 ? 'Not a single senator voted no.' : gap <= 3 ? 'That’s one of the closest confirmation votes.' : gap >= 40 ? 'That’s a wide, bipartisan margin.' : '', n.crossN ? `${n.crossN} senator${n.crossN > 1 ? 's' : ''} crossed party lines on the vote.` : '', o.divest?.length ? `Promised to sell ${o.divest.length} holding${o.divest.length > 1 ? 's' : ''} to avoid conflicts of interest.` : '', o.waivers ? `Has ${o.waivers} ethics waiver${o.waivers > 1 ? 's' : ''} on file.` : ''].filter(Boolean).join(' ');
  const clean = (s: string) => s.replace(/\s+-\s.*$|\s+-$/, '').replace(/,$/, '');
  const so: { cat: string; big: ReactNode; text: string }[] = [];
  if (n.y - n.n <= 3) so.push({ cat: 'confirm', big: `${n.y}–${n.n}`, text: n.y === n.n ? 'A tie in the Senate. The Vice President cast the deciding vote.' : `One of the closest confirmation votes. A swing of ${Math.ceil((n.y - n.n + 1) / 2)} vote${n.y - n.n > 1 ? 's' : ''} would have changed the result.` });
  if (o.pay?.length) so.push({ cat: 'money', big: M(o.pay[0][2]), text: `paid by ${clean(o.pay[0][0])} (${o.pay[0][1].toLowerCase()}) before joining government.` });
  if (o.divest?.length) so.push({ cat: 'stocks', big: o.divest.length, text: `holding${o.divest.length > 1 ? 's' : ''} promised to be sold to avoid conflicts, including ${o.divest[0]}.` });
  if (o.waivers) so.push({ cat: 'ethics', big: o.waivers, text: `conflict-of-interest waiver${o.waivers > 1 ? 's' : ''} on file, which let an official work on matters that would otherwise be off limits.` });
  if (n.crossN) so.push({ cat: 'votes', big: n.crossN, text: `senator${n.crossN > 1 ? 's' : ''} broke with their party on this vote.` });
  return <>
    <PNav title={n.name} onBack={env.onBack} />
    <section className={`phero p-N ${n.cat === 'Judges' ? 'bg-court' : 'bg-white'}`}><div className="in">{initialsFace(n.initials || n.name.split(' ').map((w: string) => w[0]).slice(0, 2).join(''), 'nomf', 92)}<h1>{n.name}</h1><div className="psub">{n.pos}</div>
      <div className="pchips"><span>{n.cat}</span><span>Confirmed {fmtISO(n.d)}</span><span>From {n.from_}</span></div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Senate vote" val={`${n.y}–${n.n}`} sub={`${pct(n.y / tot)} yes`} hot={n.y - n.n <= 3} /><Glance label="Crossed party" val={String(n.crossN)} sub="senators" hot={n.crossN > 0} /><Glance label="Ethics waivers" val={String(o.waivers ?? '—')} sub={o.docs ? `${o.docs.length} filings` : 'no filings matched'} hot={o.waivers > 0} /></div>
      <section className="pe-card"><div className="pe-h">The short version</div><p>{short}</p></section>
      <Sec title="What stands out">{so.length ? <div className="stories">{so.slice(0, 4).map((s, i) => <div key={i} className={`hcard c-${s.cat}`} style={{ cursor: 'default' }}><b>{s.big}</b><span>{s.text}</span></div>)}</div> : <div className="calm"><b>Nothing unusual</b> in the vote or the filings we could read.</div>}</Sec>
      <Sec title="How the Senate voted"><div className="group pad"><p style={{ margin: '0 0 8px' }}>Confirmed <b>{n.y}–{n.n}</b>{n.batch > 1 ? ` in a group vote with ${n.batch - 1} other nominees` : ''}.</p><div className="pbars"><PBar lbl="Republicans" a={n.br.R} /><PBar lbl="Democrats" a={n.br.D} /><PBar lbl="Independents" a={n.br.I} /></div></div></Sec>
      {o.positions?.length ? <Sec title="Jobs before government" cap={<div className="cap">From the nominee&apos;s financial disclosure.</div>}><div className="group">{o.positions.map(([org, pos, yrs]: string[], i: number) => <div key={i} className="row kv" style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">{org}</span><br /><span className="s">{pos}</span></span><span className="s">{yrs}</span></div>)}</div></Sec> : null}
      {o.pay?.length ? <Sec title="Paid by before joining" cap={<div className="cap">Salary, bonuses, fees and similar income reported for the year before nomination.</div>}><div className="group pad"><HBars rows={o.pay.map((p: any[]) => [clean(p[0]), p[2], p[1]])} fmt={M} sub={(r) => r[2]} /></div></Sec> : null}
      {o.divest?.length || o.resign?.length ? <Sec title="Ethics agreement promises" cap={<div className="cap">Read from the signed ethics agreement. Check the original for the full terms.</div>}><div className="group">{o.divest?.length ? <div className="item"><h3>Will sell</h3><p>{o.divest.join(' · ')}</p></div> : null}{o.resign?.length ? <div className="item"><h3>Will step down from</h3><p>{o.resign.join(' · ')}</p></div> : null}</div></Sec> : null}
      {o.docs ? <Sec title="Ethics filings" aside={<span className="cap" style={{ padding: 0 }}>{o.waivers ? `${o.waivers} conflict waiver${o.waivers > 1 ? 's' : ''}` : ''}</span>} cap={<div className="cap">Office of Government Ethics. Some reports are only released on request.</div>}><div className="group">{o.docs.slice().reverse().map(([d, k, u]: string[], i: number) => u ? <a key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto auto' }} href={u} target="_blank" rel="noopener"><span>{k}</span><span className="s">{fmtISO(d)}</span><Chev /></a> : <div key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto', cursor: 'default' }}><span>{k}</span><span className="s">{fmtISO(d)} · by request</span></div>)}</div></Sec> : null}
      <div className="note">From Senate roll-call votes and Office of Government Ethics filings.</div>
    </div></>;
}
