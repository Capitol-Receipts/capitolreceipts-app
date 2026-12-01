// Lobbying and committees lists (ports of pages.js lobbyingScreen and committeesScreen).
import { useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { ETHC, Env, Loading, initialsFace, useHP } from './Detail';
import { fmtISO } from '../../lib/next-app/format';
import { PARTYNAME } from '../../lib/next-app/member';
import { partyLine } from './Detail4';
import { Face } from './Member';
import { CAT } from './Member';
import { Chev, HBars } from './MemberTabs';
import { PNav } from './Rankings';
import { pct } from '../../lib/next-app/member';

export const Shell = ({ title, bg, sub, env, children }: { title: string; bg: string; sub?: string; env: Env; children: React.ReactNode }) => <>
  <PNav title={title} onBack={env.onBack} />
  <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 8px)' }}><div className="lt" style={{ paddingTop: 4 }}><div className={'lbanner ' + bg}><h1>{title}</h1>{sub && <span>{sub}</span>}</div>{null}</div>{children}</div></>;

export function LobbyingPage({ env }: { env: Env }) {
  const { G, L } = useHP();
  const [mode, setMode] = useState('groups'), [q, setQ] = useState(''), [lim, setLim] = useState(60);
  if (!G) return <Loading what="lobbying records" onBack={env.onBack} />;
  const C: any[] = Object.values(G.clients), F: any[] = Object.values(G.firms);
  const issueName = (k: string) => G.issue[k] || k;
  const total = C.reduce((a, c) => a + (c.spend || 0), 0), firmInc = F.reduce((a, f) => a + (f.inc || 0), 0);
  const lobN = C.reduce((a, c) => a + (c.nlob || 0), 0);
  const iss: Record<string, number> = {}; C.forEach((c) => (c.iss || []).forEach(([k, w]: any[]) => { iss[k] = (iss[k] || 0) + (c.spend || 0) * (typeof w === 'number' && w <= 1 ? w : 1 / (c.iss.length || 1)); }));
  const topIss = Object.entries(iss).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const top10 = [...C].sort((a, b) => b.spend - a.spend).slice(0, 10), t10 = top10.reduce((a, c) => a + c.spend, 0);
  const ql = q.trim().toLowerCase();
  const groups = mode === 'groups';
  const list = (groups ? C.filter((c) => !ql || c.n.toLowerCase().includes(ql)).sort((a, b) => b.spend - a.spend) : F.filter((f) => !ql || f.n.toLowerCase().includes(ql)).sort((a, b) => b.inc - a.inc));
  const mx = list[0] ? (groups ? list[0].spend : list[0].inc) : 1;
  const Dstat = ({ c, k, v, s }: { c: string; k: string; v: string; s: string }) => <div className={'dstat c-' + c}><span className="dic">{CAT[c].icon}</span><span className="dk">{k}</span><b className="dv">{v}</b><span className="ds">{s}</span></div>;
  return <Shell title="Lobbying" bg="bg-dusk" env={env} sub={`Who pays to influence Congress, how much, and on what. From lobbying disclosure reports, ${L?.periods || 'since Jul 2025'}.`}>
    <div className="lt"><input className="search" id="lq" type="search" placeholder={groups ? 'Search a company or group' : 'Search a lobbying firm'} value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} autoComplete="off" aria-label="Search" /></div>
    <section className="sec dash wide"><div className="bdgrid">
      <Dstat c="influence" k="Spent on lobbying" v={M(total)} s={`by ${ord(C.length)} groups`} />
      <Dstat c="money" k="Paid to lobbying firms" v={M(firmInc)} s={`${ord(F.length)} firms`} />
      <Dstat c="votes" k="Top 10 spenders" v={pct(t10 / (total || 1), 0)} s={`of all spending (${M(t10)})`} />
      {lobN ? <Dstat c="confirm" k="Lobbyists working for them" v={ord(lobN)} s="counted per group" /> : null}
    </div></section>
    {topIss.length > 0 && <section className="sec wide"><div className="sh"><h2>What they lobby on</h2><span className="cap" style={{ padding: 0 }}>estimated spending by issue</span></div><div className="group pad isbars"><HBars rows={topIss.map(([k, v]) => [issueName(k), v] as [string, number])} fmt={M} /></div></section>}
    <div className="seg" role="group" style={{ marginTop: 12 }}>{[['groups', 'Groups that pay'], ['firms', 'Firms that get paid']].map(([k, l]) => <button key={k} aria-pressed={k === mode} onClick={() => { setMode(k); setLim(60); }}>{l}</button>)}</div>
    <section className="sec wide"><div className="sh"><h2>{groups ? 'Biggest spenders' : 'Biggest firms'}</h2><span className="cap" style={{ padding: 0 }}>{ord(list.length)}</span></div>
      <div className="lt-head lt-lob"><span>#</span><span>{groups ? 'Company or group' : 'Lobbying firm'}</span><span>{groups ? 'Top issues' : 'Clients'}</span><span className="r">{groups ? 'Spent on lobbying' : 'Paid by clients'}</span></div>
      <div className="lcards tbl">{list.slice(0, lim).map((c: any, i: number) => <button key={c.id} className="lbcard" {...(groups ? { 'data-lob': c.id } : { 'data-firm': c.id })}><span className="lrank">{i + 1}</span><span className="lbmain"><b>{c.n}</b><span className="lbar"><i style={{ width: ((groups ? c.spend : c.inc) / mx * 100).toFixed(1) + '%' }} /></span><span className="liss">{groups ? <>{(c.iss || []).slice(0, 3).map(([k]: any[]) => <em key={k}>{issueName(k)}</em>)}{c.nlob ? <small>{c.nlob} lobbyists</small> : null}</> : <small>{c.ncl} clients</small>}</span></span><span className="lval">{M(groups ? c.spend : c.inc)}</span></button>)}{!list.length && <div className="empty">No matches.</div>}</div>
      {list.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}
      <div className="cap">{groups ? 'Companies and organizations ranked by reported lobbying spending.' : 'Lobbying firms ranked by what clients paid them.'}</div></section>
  </Shell>;
}

export function CommitteesPage({ env }: { env: Env }) {
  const { G } = useHP();
  const [mode, setMode] = useState('house');
  if (!G) return <Loading what="committees" onBack={env.onBack} />;
  const list: any[] = Object.values(G.comm).filter((c: any) => c.ch === mode).sort((a: any, b: any) => a.short.localeCompare(b.short));
  return <Shell title="Committees" bg="bg-capfull" env={env} sub={`${Object.keys(G.comm).length} House, Senate and joint committees`}>
    <div className="seg" role="group">{[['house', 'House'], ['senate', 'Senate'], ['joint', 'Joint']].map(([k, l]) => <button key={k} aria-pressed={k === mode} onClick={() => setMode(k)}>{l}</button>)}</div>
    <div className="sec"><div className="group">{list.map((c) => { const ch = c.mem.find((r: any[]) => /^Chair/.test(r[1])); const cm = ch && env.byId[ch[0]]; return <button key={c.id} className="row plain" data-com={c.id} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{c.short}</span><br /><span className="s">{c.mem.length} members{cm ? ` · Chair: ${cm.name}` : ''}</span></span><span /><Chev /></button>; })}</div>
      <div className="cap">Committees write and review bills before the full House or Senate votes. Members often oversee the industries that fund them.</div></div>
  </Shell>;
}

export function EthicsListPage({ env }: { env: Env }) {
  const { G, H } = useHP();
  const [q, setQ] = useState(''), [est, setEst] = useState<string | null>(null), [lim, setLim] = useState(60);
  if (!G) return <Loading what="ethics records" onBack={env.onBack} />;
  const all: any[] = G.ethics;
  const nameOf = (w: string) => (env.byId[w]?.name) || H?.HP[w]?.n || '';
  const ql = q.toLowerCase();
  const list = all.filter((e) => (!est || e.st === est) && (!ql || (e.t + ' ' + e.who.map(nameOf).join(' ')).toLowerCase().includes(ql)));
  const yr = new Date().getFullYear();
  const recent = all.filter((e) => e.d >= `${yr - 1}-01-01`);
  const named = new Set<string>(); recent.forEach((e) => e.who.forEach((w: string) => named.add(w)));
  const cur = [...named].map((w) => env.byId[w]).filter(Boolean);
  const pc = { D: cur.filter((m) => m.party === 'D').length, R: cur.filter((m) => m.party === 'R').length };
  const open = all.filter((e) => /review|investigation|Referred/.test(e.st)).length;
  const byStatus: Record<string, number> = {}; all.forEach((e) => { byStatus[e.st] = (byStatus[e.st] || 0) + 1; });
  const stOrder = Object.entries(byStatus).sort((a, b) => b[1] - a[1]);
  const mx = stOrder[0] ? stOrder[0][1] : 1;
  const tone = (st: string) => ETHC[st] === 'No' ? 'bad' : ETHC[st] === 'Yes' ? 'good' : ETHC[st] === 'off' ? 'neutral' : 'open';
  const card = (e: any) => {
    const m = e.who[0] && env.byId[e.who[0]]; const p = e.who[0] && (m || H?.HP[e.who[0]]);
    const who = p ? (m ? m.name : p.n) : '';
    const pl = m ? partyLine(m) : p && p.pc ? (PARTYNAME[p.pc] || '') + ' · former member' : '';
    return <button key={e.id} className={'ecard t-' + tone(e.st)} data-eth={e.id}><span className="ectop"><span className="est">{e.st}</span><span className="ed">{fmtISO(e.d)}</span></span>
      <span className="eh">{p ? (m ? <Face m={m} size={40} /> : initialsFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc, 40)) : <span className="face fb nomf" style={{ width: 40, height: 40, fontSize: 15 }}>§</span>}<span style={{ minWidth: 0 }}><b>{who || e.t}</b>{pl && <small>{pl}</small>}</span></span>
      {who && e.t !== who && !/^Representative /.test(e.t) ? <span className="et">{e.t}</span> : null}
      {e.body ? <span className="eb">{e.body.slice(0, 180)}{e.body.length > 180 ? '…' : ''}</span> : null}</button>;
  };
  const Dstat = ({ c, k, v, s }: { c: string; k: string; v: string; s: string }) => <div className={'dstat c-' + c}><span className="dic">{CAT[c].icon}</span><span className="dk">{k}</span><b className="dv">{v}</b><span className="ds">{s}</span></div>;
  return <Shell title="Ethics reviews" bg="bg-court" env={env} sub="Every public statement from the House Committee on Ethics. A review is not a finding of wrongdoing.">
    <div className="lt"><input className="search" id="eq" type="search" placeholder="Search a name or topic" value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} autoComplete="off" aria-label="Search a name or topic" /></div>
    <section className="sec dash wide"><div className="bdgrid">
      <Dstat c="ethics" k="Public statements" v={ord(all.length)} s={'since ' + (all.length ? all[all.length - 1].d.slice(0, 4) : '')} />
      <Dstat c="votes" k={`Since Jan ${yr - 1}`} v={ord(recent.length)} s={`statements, naming ${named.size} people`} />
      <Dstat c="influence" k="Still open" v={ord(open)} s="under review or investigation" />
      {pc.D + pc.R > 0 && <div className="bsplit"><div className="boph"><b>Current members named since {yr - 1}</b><span>by party</span></div><div className="bopbar">{pc.D ? <span className="bseg p-D" style={{ flex: pc.D }}>{pc.D}</span> : null}{pc.R ? <span className="bseg p-R" style={{ flex: pc.R }}>{pc.R}</span> : null}</div><div className="bopk"><span><i className="p-D" />{pc.D} Democrats</span><span><i className="p-R" />{pc.R} Republicans</span></div></div>}
    </div></section>
    <section className="sec wide"><div className="sh"><h2>By outcome</h2>{est && <button onClick={() => { setEst(null); setLim(60); }}>Show all</button>}</div><div className="estat">{stOrder.map(([k, n]) => <button key={k} className={`estrow t-${tone(k)} ${est === k ? 'on' : ''}`} onClick={() => { setEst(k); setLim(60); }}><span>{k}</span><span className="eb2"><i style={{ width: (n / mx * 100).toFixed(1) + '%' }} /></span><b>{n}</b></button>)}</div></section>
    <section className="sec wide"><div className="sh"><h2>{est || 'Latest statements'}</h2><span className="cap" style={{ padding: 0 }}>{ord(list.length)}</span></div><div className="ecards">{list.slice(0, lim).map(card)}{!list.length && <div className="empty">No matches.</div>}</div>
      {list.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}<div className="cap">The Senate Ethics Committee rarely publishes statements, so these are House only.</div></section>
  </Shell>;
}
