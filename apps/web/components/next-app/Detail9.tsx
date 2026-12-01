// Lobbying and committees lists (ports of pages.js lobbyingScreen and committeesScreen).
import { useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { Env, Loading, useHP } from './Detail';
import { CAT } from './Member';
import { Chev, HBars } from './MemberTabs';
import { PNav } from './Rankings';
import { pct } from '../../lib/next-app/member';

const Shell = ({ title, bg, sub, env, children }: { title: string; bg: string; sub?: string; env: Env; children: React.ReactNode }) => <>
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
