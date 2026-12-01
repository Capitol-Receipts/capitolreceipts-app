// Detail screens: lobbying group, firm, ethics matter, committee, bill (ports of pages.js / hist.js page renderers).
import { ReactNode, useEffect, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { fmtISO } from '../../lib/next-app/format';
import { Hist, Pages, bkParse, billStatus, congLabel, ensureFull, loadHist, loadPages, ROLE_SHORT, yrsTxt } from '../../lib/next-app/hist';
import { Mem, PN, lobbyData, nth } from '../../lib/next-app/member';
import { Face, Glance, svgIcon } from './Member';
import { Cap, Chev, ColChart, HBars, Sec } from './MemberTabs';
import { loadCompanies } from '../../lib/next-app/hist';
import { PNav } from './Rankings';
import { dbGet } from '../../lib/next-app/db';
import { store } from '../../lib/next-app/store';

export type Env = { list: Mem[]; byId: Record<string, Mem>; onBack: () => void };
export function useHP() {
  const [H, setH] = useState<Hist | null>(null), [G, setG] = useState<Pages | null>(null), [L, setL] = useState<any>(null);
  useEffect(() => { let live = true; loadHist().then((h) => live && setH(h)).catch(() => {}); loadPages().then((g) => live && setG(g)).catch(() => {}); lobbyData().then((l) => live && setL(l)).catch(() => {}); return () => { live = false; }; }, []);
  return { H, G, L };
}
/** True once the record's full detail has loaded (or it has none to load). */
export function useFull(kind: Parameters<typeof ensureFull>[0], id: string, target: any): boolean {
  const [, bump] = useState(0);
  useEffect(() => { let live = true; if (target && !target._full) ensureFull(kind, id, target).then(() => live && bump((x) => x + 1)); return () => { live = false; }; }, [kind, id, !!target]); // eslint-disable-line react-hooks/exhaustive-deps
  return !target || !!target._full;
}
export const Loading = ({ what, onBack }: { what: string; onBack: () => void }) => <><PNav title="" onBack={onBack} /><div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 16px)' }}><div className="calm">Loading {what}…</div></div></>;
export const NotFound = ({ onBack }: { onBack: () => void }) => <><PNav title="" onBack={onBack} /><div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 16px)' }}><div className="empty">Not found.</div></div></>;
const Hero = ({ bg, kind, title, sub, chips, big = 40 }: { bg: string; kind: string; title: string; sub?: ReactNode; chips?: ReactNode; big?: number }) =>
  <section className={'phero p-N ' + bg}><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">{kind}</span><h1 style={{ fontSize: title.length > big ? 24 : 30 }}>{title}</h1>{sub ? <div className="psub">{sub}</div> : null}{chips ? <div className="pchips">{chips}</div> : null}</div></section>;
const A = ({ href, children }: { href: string; children: ReactNode }) => <a className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={href} target="_blank" rel="noopener"><span>{children}</span><Chev /></a>;
const ICO_PN = (t: string) => t;
export const initialsFace = (initials: string, cls: string, size = 44) => <span className={'face fb ' + cls} style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>{initials}</span>;
const partyLine = (m: Mem) => `${m.partyName} · ${m.chamber === 'Senate' ? 'Senator' : m.delegate ? 'Delegate' : 'Rep.'} · ${m.chamber === 'Senate' ? m.stateName : m.state + (m.district ? '-' + m.district : '')}`;
export const MemRow = ({ m, right }: { m: Mem; right?: ReactNode }) => <button className="row" data-p={m.id}><Face m={m} size={44} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{partyLine(m)}</span></span><span className="rr">{right != null ? <span className="val">{right}</span> : null}<Chev /></span></button>;
export const PastRow = ({ p, right }: { p: any; right?: ReactNode }) => { const last = p.t[p.t.length - 1] || []; return <button className="row" data-hp={p.id}>{initialsFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc)}<span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{[ROLE_SHORT[last[0]], last[3], p.firstY ? yrsTxt(p.firstY, p.lastY) : null, last[5]].filter(Boolean).join(' · ')}</span></span><span className="rr">{right != null ? <span className="val">{right}</span> : null}<Chev /></span></button>; };
export const BillRowR = ({ k, H, right, sub }: { k: string; H: Hist | null; right?: ReactNode; sub?: string }) => {
  const b = H?.bills[k], p = bkParse(k), title = b ? (b[1] || b[0]) : sub;
  return <button className="row plain" {...(b ? { 'data-bk': k } : {})} style={{ gridTemplateColumns: '1fr auto auto', ...(b ? {} : { cursor: 'default' }) }}><span style={{ minWidth: 0 }}><span className="t clamp">{title || p.label}</span><span className="s">{p.label} · {congLabel(p.c)}{b ? ' · ' + billStatus(b)[0] : ''}</span></span>{right}{b ? <Chev /> : null}</button>;
};
const PersonRow = ({ id, env, H, right }: { id: string; env: Env; H: Hist | null; right?: ReactNode }) => env.byId[id] ? <MemRow m={env.byId[id]} right={right} /> : H?.HP[id] ? <PastRow p={H.HP[id]} right={right} /> : null;
const qtr = (q: string) => q.replace(/^(\d{4}) Q(\d)$/, (_, y, n) => `Q${n} '${y.slice(2)}`);
const LobRow = ({ n, p }: { n: string; p?: string }) => <div className="row kv" style={{ gridTemplateColumns: '1fr' }}><span><span className="t">{n}</span>{p ? <><br /><span className="s">Past government job: {p}</span></> : null}</span></div>;
const ckey = (n: string) => (n || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !['the', 'inc', 'llc', 'corp', 'corporation', 'co', 'company', 'lp', 'llp', 'ltd', 'formerly', 'dba'].includes(w)).join('');
const clientIdOf = (G: Pages, name: string) => { const k = ckey(name); let best: any = null; for (const c of Object.values(G.clients)) if (ckey(c.n) === k && (!best || c.spend > best.spend)) best = c; return best?.id as string | undefined; };

export function ClientPage({ id, env }: { id: string; env: Env }) {
  const { H, G, L } = useHP();
  const full = useFull('lobby_clients', id, G?.clients[id]);
  const [coId, setCoId] = useState<string | null>(null);
  useEffect(() => { let live = true; loadCompanies().then((c) => live && setCoId(c.byLob[id] || null)).catch(() => {}); return () => { live = false; }; }, [id]);
  if (!G || !full) return <Loading what="lobbying records" onBack={env.onBack} />;
  const c = G.clients[id]; if (!c) return <NotFound onBack={env.onBack} />;
  const inhouse = c.firms.find((f: any[]) => f[3]), hired = c.firms.filter((f: any[]) => !f[3]);
  const issue = (k: string) => G.issue[k] || k;
  return <>
    <PNav title={c.n} onBack={env.onBack} />
    <Hero bg="bg-capitol" kind="Lobbying group" title={c.n} sub={`Reported lobbying, ${L?.periods || ''}`} />
    <div className="wrap">
      <div className="glance"><Glance label="Spent" val={M(c.spend)} sub="on lobbying" hot={false} /><Glance label="Firms hired" val={String(hired.length)} sub={inhouse ? 'plus in-house staff' : 'outside firms'} hot={false} /><Glance label="Lobbyists" val={String(c.nlob)} sub={c.ex.length ? `${c.ex.length} ex-Hill staff` : 'registered'} hot={c.ex.length > 0} /></div>
      {coId && <section className="sec"><div className="group"><button className="row plain" data-co={coId} style={{ gridTemplateColumns: '1fr auto' }}><span><span className="t">See the full company page</span><br /><span className="s">Its PAC, lobbying, stock trades by members and federal contracts together</span></span><Chev /></button></div></section>}
      {c.yh?.length > 1 && <Sec title={`Lobbying every year since ${c.yh[0][0]}`} cap={<Cap>Yearly totals from every lobbying report they appear on. Reports before 2008 were filed twice a year.</Cap>}><div className="group pad"><div className="bigline"><b>{M(c.yh.reduce((a: number, x: any[]) => a + x[1], 0))}</b><span>reported since {c.yh[0][0]}</span></div><div style={{ marginTop: 12 }}><ColChart rows={c.yh.map(([y, v]: any[]) => [`'${String(y).slice(2)}`, v])} fmt={M} showVals={false} every={Math.max(1, Math.ceil(c.yh.length / 7))} h={130} /></div></div></Sec>}
      {c.q.length > 1 && <Sec title="Spending by quarter"><div className="group pad"><ColChart rows={c.q.map(([q, v]: any[]) => [qtr(q), v])} fmt={M} h={130} /></div></Sec>}
      {c.iss.length > 0 && <Sec title="What they lobbied on" cap={<Cap>Issue areas named in their lobbying reports.</Cap>}><div className="group pad"><HBars rows={c.iss.map(([k, v]: any[]) => [issue(k), v])} fmt={(v) => v + ' report' + (v > 1 ? 's' : '')} /></div></Sec>}
      {c.bills.length > 0 && <Sec title="Bills they named" aside={<span className="cap" style={{ padding: 0 }}>{c.bills.length}</span>} cap={<Cap>How many of their reports named each bill. Reports don&apos;t say whether they supported or opposed it.</Cap>}><div className="group">{c.bills.map(([k, n]: any[]) => H?.bills[k] ? <BillRowR key={k} k={k} H={H} right={<span className="s">{n}×</span>} /> : <div key={k} className="row plain" style={{ cursor: 'default', gridTemplateColumns: '1fr auto' }}><span className="t">{bkParse(k).label}</span><span className="s">{n}×</span></div>)}</div></Sec>}
      {c.ex.length > 0 && <Sec title="Former congressional staff working for them"><div className="group">{c.ex.map(([mid, nm, pos]: any[], i: number) => <div key={i}><div className="item"><h3>{nm}</h3><p className="s" style={{ color: 'var(--soft)', fontSize: 13 }}>Past job: {pos}</p></div><PersonRow id={mid} env={env} H={H} right="Former boss" /></div>)}</div></Sec>}
      {c.ents.length > 0 && <Sec title="Who they lobbied"><div className="group pad"><HBars rows={c.ents} fmt={(v) => v + '×'} /></div></Sec>}
      <Sec title="Who they paid to lobby"><div className="group">{c.firms.map(([n, v, k, ih, fid]: any[], i: number) => { const T = fid ? 'button' : 'div'; return <T key={i} className="row plain" {...(fid ? { 'data-firm': fid } : {})} style={{ gridTemplateColumns: '1fr auto auto', ...(fid ? {} : { cursor: 'default' }) }}><span style={{ minWidth: 0 }}><span className="t">{ih ? 'Their own lobbyists' : n}</span><br /><span className="s">{k} report{k > 1 ? 's' : ''}</span></span><span className="val" style={{ fontSize: 15 }}>{M(v)}</span>{fid ? <Chev /> : <span />}</T>; })}</div></Sec>
      {c.lob.length > 0 && <Sec title="Lobbyists" aside={<span className="cap" style={{ padding: 0 }}>{c.nlob}</span>} cap={c.nlob > c.lob.length ? <Cap>Showing {c.lob.length} of {c.nlob}, people with past government jobs first.</Cap> : undefined}><div className="group">{c.lob.map(([n, p]: any[], i: number) => <LobRow key={i} n={n} p={p} />)}</div></Sec>}
      <Sec title="Original reports"><div className="group">{c.fil.map(([p, u, v, reg]: any[], i: number) => <a key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto auto' }} href={u} target="_blank" rel="noopener"><span style={{ minWidth: 0 }}><span className="t">{p}</span><br /><span className="s">{reg}</span></span><span className="val" style={{ fontSize: 15 }}>{M(v)}</span><Chev /></a>)}<A href={`https://lda.gov/filings/public/filing/search/?client_name=${encodeURIComponent(c.n)}`}>Every report on lda.gov</A></div></Sec>
      <div className="note">From Lobbying Disclosure Act reports filed with Congress. Lobbying is legal; these reports are how it&apos;s made public.</div>
    </div></>;
}

export function FirmPage({ id, env }: { id: string; env: Env }) {
  const { G, L } = useHP();
  if (!G) return <Loading what="lobbying records" onBack={env.onBack} />;
  const f = G.firms[id]; if (!f) return <NotFound onBack={env.onBack} />;
  const issue = (k: string) => G.issue[k] || k;
  return <>
    <PNav title={f.n} onBack={env.onBack} />
    <Hero bg="bg-capitol" kind="Lobbying firm" title={f.n} sub={`Reported income, ${L?.periods || ''}`} />
    <div className="wrap">
      <div className="glance"><Glance label="Paid" val={M(f.inc)} sub="by clients" hot={false} /><Glance label="Clients" val={String(f.ncl)} sub="groups and companies" hot={false} /><Glance label="Lobbyists" val={String(f.nlob)} sub="registered" hot={false} /></div>
      <Sec title="Biggest clients"><div className="group">{f.cl.map(([cid0, n, v]: any[], i: number) => { const cid = cid0 || clientIdOf(G, n) || ''; const T = cid ? 'button' : 'div'; return <T key={i} className="row plain" {...(cid ? { 'data-lob': cid } : {})} style={{ gridTemplateColumns: '1fr auto auto', ...(cid ? {} : { cursor: 'default' }) }}><span className="t">{n}</span><span className="val" style={{ fontSize: 15 }}>{M(v)}</span>{cid ? <Chev /> : <span />}</T>; })}</div></Sec>
      {f.iss.length > 0 && <Sec title="Issues they work on"><div className="group pad"><HBars rows={f.iss.map(([k, v]: any[]) => [issue(k), v])} fmt={(v) => v + '×'} /></div></Sec>}
      {f.lob.length > 0 && <Sec title="Lobbyists" aside={<span className="cap" style={{ padding: 0 }}>{f.nlob}</span>}><div className="group">{f.lob.map(([n, p]: any[], i: number) => <LobRow key={i} n={n} p={p} />)}</div></Sec>}
      <div className="sec"><div className="group"><A href={`https://lda.gov/filings/public/filing/search/?registrant_name=${encodeURIComponent(f.n)}`}>Every report on lda.gov</A></div></div>
      <div className="note">From Lobbying Disclosure Act reports.</div>
    </div></>;
}

export const ETHC: Record<string, string> = { 'Formal investigation': 'No', Reproved: 'No', 'Contempt referral': 'No', 'Under review': '', 'Referred for review': '', 'Report released': '', Closed: 'Yes', 'Working group review': '', 'Statement issued': 'off' };
export function EthRow({ e, env, H }: { e: any; env: Env; H: Hist | null }) {
  const w = e.who[0], m = w && env.byId[w], p = w && (m || H?.HP[w]);
  return <button className="row" data-eth={e.id}>{p ? (m ? <Face m={m} size={44} /> : initialsFace(p.initials, p.pc === 'N' ? 'nomf' : 'ring-' + p.pc)) : <span className="face fb nomf" style={{ width: 44, height: 44, fontSize: 15 }}>§</span>}<span style={{ minWidth: 0 }}><span className="t clamp">{e.t}</span><span className="s">{fmtISO(e.d)}</span></span><span className="rr"><span className={'tag ' + (ETHC[e.st] === 'No' ? '' : 'off')} style={{ fontSize: 11 }}>{e.st}</span><Chev /></span></button>;
}
export function EthicsPage({ id, env }: { id: string; env: Env }) {
  const { H, G } = useHP();
  if (!G) return <Loading what="ethics records" onBack={env.onBack} />;
  const e = G.ethics.find((x) => x.id === id); if (!e) return <NotFound onBack={env.onBack} />;
  const related = G.ethics.filter((x) => x.id !== e.id && x.who.some((w: string) => e.who.includes(w)));
  return <>
    <PNav title="Ethics Committee" onBack={env.onBack} />
    <Hero bg="bg-court2" kind="House Ethics Committee" title={e.t} big={60} sub={fmtISO(e.d)} chips={<span>{e.st}</span>} />
    <div className="wrap">
      {e.who.length > 0 && <div className="sec" style={{ marginTop: 16 }}><div className="sh"><h2>Who it&apos;s about</h2></div><div className="group">{e.who.map((w: string) => <PersonRow key={w} id={w} env={env} H={H} />)}</div></div>}
      <Sec title="What the committee said" cap={<Cap>The committee&apos;s own words. An investigation or review is not a finding that rules were broken.</Cap>}><div className="group pad"><p className="bio">{e.body}</p></div></Sec>
      <Sec title="Documents"><div className="group">{e.pdfs.map((u: string, i: number) => <A key={i} href={u}>{decodeURIComponent(u.split('/').pop() || '').replace(/[-_]/g, ' ').replace(/\.pdf$/i, '')}</A>)}<A href={e.url}>Statement on ethics.house.gov</A></div></Sec>
      {related.length > 0 && <Sec title="Other statements about them"><div className="group">{related.map((x) => <EthRow key={x.id} e={x} env={env} H={H} />)}</div></Sec>}
      <div className="note">From public statements of the House Committee on Ethics.</div>
    </div></>;
}

const cnorm = (s: string) => (s || '').toLowerCase().replace(/^(the )?(house|senate|joint|u\.s\. senate|united states senate)\s+/, '').replace(/\b(permanent |special )?(select )?committee( on)?\b/g, '').replace(/^\s*(permanent |special )?select\s+/, '').replace(/^ *(the|on) /, '').replace(/[^a-z]/g, '');
export function commFor(G: Pages, name: string, ch: string) {
  const ix: Record<string, Record<string, string>> = {};
  Object.values(G.comm).forEach((c) => { const k = cnorm(c.short || c.n); (ix[k] = ix[k] || {})[c.ch[0].toUpperCase()] = c.id; });
  const m = ix[cnorm(name)]; if (!m) return null;
  const low = (name || '').toLowerCase(); const pref = low.startsWith('senate') ? 'S' : low.startsWith('house') ? 'H' : low.startsWith('joint') ? 'J' : ch;
  return m[pref] || m.H || m.S || m.J;
}
export function CommPage({ id, env }: { id: string; env: Env }) {
  const { H, G } = useHP();
  if (!G) return <Loading what="committee records" onBack={env.onBack} />;
  const c = G.comm[id]; if (!c) return <NotFound onBack={env.onBack} />;
  const short = c.short || c.n;
  const ms = c.mem.map((r: any[]) => ({ m: env.byId[r[0]], t: r[1], side: r[2] })).filter((x: any) => x.m);
  const lead = ms.filter((x: any) => /Chair|Ranking/.test(x.t) && !/Vice/.test(x.t));
  const maj = ms.filter((x: any) => x.side === 'majority'), min = ms.filter((x: any) => x.side !== 'majority');
  const pc = (p: string) => ms.filter((x: any) => x.m.party === p).length;
  const raised = ms.reduce((a: number, x: any) => a + (x.m.money?.rec || 0), 0);
  const ind: Record<string, number> = {};
  ms.forEach((x: any) => (x.m.industries || []).forEach((r: any[]) => { if (/^(Other or not listed|Not employed|Retired|Other business|Politicians|Party committees)/.test(r[0])) return; ind[r[0]] = (ind[r[0]] || 0) + r[1] + r[2]; }));
  const topInd = Object.entries(ind).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const ct = ms.reduce((a: number, x: any) => a + (x.m.commTrades || 0), 0), tr = ms.reduce((a: number, x: any) => a + (x.m.tradeN || 0), 0);
  const traders = ms.filter((x: any) => x.m.tradeN).sort((a: any, b: any) => b.m.tradeN - a.m.tradeN).slice(0, 5);
  const chn = ({ house: 'House', senate: 'Senate', joint: 'Joint' } as any)[c.ch] || '';
  return <>
    <PNav title={short} onBack={env.onBack} />
    <section className="phero p-N bg-capfull"><div className="in" style={{ paddingTop: 'calc(var(--navh) + 18px)' }}><span className="billno">{chn} committee</span><h1 style={{ fontSize: short.length > 40 ? 24 : 30 }}>{short}</h1>
      <div className="pchips"><span>{ms.length} members</span><span>{pc('R')} R · {pc('D')} D{pc('I') ? ` · ${pc('I')} I` : ''}</span>{c.subs.length ? <span>{c.subs.length} subcommittees</span> : null}</div></div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Members raised" val={M(raised)} sub="for 2026 races" hot={false} /><Glance label="Stock trades" val={ord(tr)} sub={`by members${ct ? `, ${ct} tied to their committees` : ''}`} hot={ct > 0} /><Glance label="New laws" val={String(c.nlaws)} sub="since 2023" hot={false} /></div>
      {c.jur && <Sec title="What it's in charge of"><div className="group pad"><p className="bio">{c.jur}</p></div></Sec>}
      {lead.length > 0 && <Sec title="Who runs it"><div className="group">{lead.map((x: any) => <MemRow key={x.m.id} m={x.m} right={x.t} />)}</div></Sec>}
      {topInd.length > 0 && <Sec title="Who funds its members" cap={<Cap>Combined 2025–26 money to everyone on the committee, by donor industry. Useful for spotting industries giving to the people who oversee them.</Cap>}><div className="group pad"><HBars rows={topInd} /></div></Sec>}
      {traders.length > 0 && <Sec title="Most active stock traders on it" cap={<Cap>&quot;Tied&quot; means trades in industries their committees oversee.</Cap>}><div className="group">{traders.map((x: any) => <MemRow key={x.m.id} m={x.m} right={<>{ord(x.m.tradeN)}{x.m.commTrades ? <> <small style={{ color: 'var(--flag)' }}>{x.m.commTrades} tied</small></> : null}</>} />)}</div></Sec>}
      {c.laws.length > 0 && <Sec title="Recent laws that went through it"><div className="group">{c.laws.map((k: string) => <BillRowR key={k} k={k} H={H} />)}</div></Sec>}
      <Sec title="Majority" aside={<span className="cap" style={{ padding: 0 }}>{maj.length}</span>}><div className="group">{maj.map((x: any) => <MemRow key={x.m.id} m={x.m} right={x.t || undefined} />)}</div></Sec>
      <Sec title="Minority" aside={<span className="cap" style={{ padding: 0 }}>{min.length}</span>}><div className="group">{min.map((x: any) => <MemRow key={x.m.id} m={x.m} right={x.t || undefined} />)}</div></Sec>
      {c.subs.length > 0 && <Sec title="Subcommittees"><div className="group">{c.subs.map(([n, r]: any[], i: number) => { const chair = r.find((x: any[]) => /^Chair/.test(x[1])); const cm = chair && env.byId[chair[0]]; return <div key={i} className="row kv" style={{ gridTemplateColumns: '1fr' }}><span><span className="t">{n}</span><br /><span className="s">{r.length} members{cm ? ` · Chair: ${cm.name}` : ''}</span></span></div>; })}</div></Sec>}
      <Sec title="Contact"><div className="group">{c.url && <A href={c.url}>Committee website</A>}{c.phone && <div className="row kv"><span className="k">Phone</span><span className="v" style={{ userSelect: 'all' }}>{c.phone}</span></div>}{c.addr && <div className="row kv"><span className="k">Office</span><span className="v">{c.addr.replace(/;/g, ',')}</span></div>}</div></Sec>
      <div className="note">Membership from the official committee rosters. Money and trades are each member&apos;s own totals.</div>
    </div></>;
}


const VW: Record<string, string> = { Y: 'Yes', N: 'No', P: 'Present', '.': 'Didn’t vote' };
const cvCache: Record<string, Promise<any>> = {};
export const loadCV = (id: string) => cvCache[id] || (cvCache[id] = dbGet<{ data: any }[]>('congress_votes?select=data&id=eq.' + id).then((r) => r[0]?.data || 'missing').catch(() => 'error'));
/** "How your reps voted" + "Every recorded vote on this bill" (friendly.js / votes.js). */
function RepVotes({ k, env }: { k: string; env: Env }) {
  const [c, type, num] = k.split('-'); const code = (type + num).toUpperCase();
  const [cv, setCv] = useState<Record<string, any> | null>(null);
  useEffect(() => { let live = true; Promise.all(['H', 'S'].map((ch) => loadCV(`${c}-${ch}`).then((d) => [ch, d] as [string, any]))).then((r) => live && setCv(Object.fromEntries(r))); return () => { live = false; }; }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  const home = store.get<string>('home', ''), dist = store.get<number[]>('dist', []);
  const reps = home ? env.list.filter((m) => m.state === home && (m.chamber === 'Senate' || !dist?.length || dist.includes(+m.district || 0))).sort((a, b) => a.chamber === b.chamber ? (+a.district || 0) - (+b.district || 0) : a.chamber === 'Senate' ? -1 : 1) : [];
  const head = <div className="sh"><h2>How your reps voted</h2></div>;
  if (!cv) return <section className="sec yrv">{head}<div className="calm">Loading votes…</div></section>;
  const all: [string, any[]][] = [];
  const blocks: ReactNode[] = [];
  (['H', 'S'] as const).forEach((ch) => {
    const d = cv[ch]; if (!d || typeof d !== 'object') return;
    const ris = (d.rc as any[][]).map((r, i) => [r, i] as [any[], number]).filter(([r]) => r[2] === code);
    ris.forEach(([r]) => all.push([ch, r]));
    if (!reps.length) return;
    ris.slice(-6).reverse().forEach(([r, ri]) => {
      const rows = reps.map((m) => { const i = (d.m as any[][]).findIndex((x) => x[0] === m.id); if (i < 0) return null; const v = d.v[i][ri]; return <button className="row" data-p={m.id} key={m.id} style={{ gridTemplateColumns: 'auto 1fr auto' }}><Face m={m} size={40} /><span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{partyLine(m)}</span></span><span className={'cast ' + (v === 'Y' ? 'Yes' : v === 'N' ? 'No' : '')}>{VW[v] || '—'}</span></button>; }).filter(Boolean);
      if (rows.length) blocks.push(<div key={ch + r[0]}><button className="yrvh linkish" data-vote={`${c}-${ch}-${r[0]}`}>{ch === 'H' ? 'House' : 'Senate'} vote · {fmtISO(r[1])} · {r[3] || r[4] || ''} ({r[5]}–{r[6]}) ›</button><div className="group">{rows}</div></div>);
    });
  });
  const allVotes = all.length ? <><div className="sh" style={{ marginTop: 14 }}><h3 style={{ margin: 0, fontSize: 16 }}>Every recorded vote on this bill</h3></div><div className="group">{all.slice(-15).reverse().map(([ch, r]) => <button key={ch + r[0]} className="row plain" data-vote={`${c}-${ch}-${r[0]}`} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{r[3] || 'Vote'}</span><br /><span className="s">{ch === 'H' ? 'House' : 'Senate'} · {fmtISO(r[1])}{r[4] ? ' · ' + r[4] : ''}</span></span><span className="val">{r[5]}–{r[6]}</span><Chev /></button>)}</div></> : null;
  return <section className="sec yrv">{head}
    {!reps.length ? <div className="calm">Add your ZIP code on the Search page to see how your senators and representative voted on bills like this one.</div> : !blocks.length ? <div className="calm">{all.length ? 'Your current reps weren’t in office for the recorded votes on this bill.' : 'This bill never got a recorded vote. Many bills pass by voice vote or never reach a vote.'}</div> : blocks}
    {allVotes}</section>;
}

const BURL: Record<string, string> = { hr: 'house-bill', s: 'senate-bill', hjres: 'house-joint-resolution', sjres: 'senate-joint-resolution' };
export function BillPage({ k, env }: { k: string; env: Env }) {
  const { H, G, L } = useHP();
  const full = useFull('bills', k, H?.bills[k]);
  if (!H || !full) return <Loading what="bill records" onBack={env.onBack} />;
  const b = H.bills[k]; if (!b) return <><PNav title="" onBack={env.onBack} /><div className="wrap"><div className="empty">Bill not found.</div></div></>;
  const p = bkParse(k); const [title, short, spId, spn, intro, cos, cosp, pa, com, sum, ms, law, la, votes] = b;
  const [st, stc] = billStatus(b);
  const dk = p.dk;
  const lob = p.c === 119 ? L?.bills?.[dk] : null;
  const senateFirst = p.ty[0] === 's';
  const steps: [string, string][] = [['Introduced', intro], senateFirst ? ['Senate', ms.S] : ['House', ms.H], senateFirst ? ['House', ms.H] : ['Senate', ms.S], ['President', ms.P || ms.L || ms.V], [ms.V && !ms.L ? 'Vetoed' : 'Law', ms.L || (ms.V && !ms.L ? ms.V : '')]];
  const done = steps.filter((s) => s[1]).length;
  const cs = (['D', 'R', 'I'] as const).map((x) => [x, (cosp || {})[x] || 0] as [string, number]).filter((x) => x[1]);
  const pb = (lbl: string, a?: number[]) => a && a[0] + a[1] ? <div className="pbar"><span>{lbl}</span><span className="bar"><span style={{ width: a[0] / (a[0] + a[1]) * 100 + '%', background: 'var(--yes)' }} /><span style={{ width: a[1] / (a[0] + a[1]) * 100 + '%', background: 'var(--no)' }} /></span><span className="num">{a[0]}–{a[1]}</span></div> : null;
  const sp = env.byId[spId] || H.HP[spId];
  const spRow = sp ? (env.byId[spId] ? <MemRow m={env.byId[spId]} right="Sponsor" /> : <PastRow p={sp} right="Sponsor" />) : <div className="row plain" style={{ cursor: 'default' }}><span className="t">{spn}</span></div>;
  return <>
    <header className="pnav" id="nav"><div className="in"><button onClick={env.onBack} aria-label="Back">{svgIcon(<path d="M15 4l-8 8 8 8" />, 2.4)}</button><span className="mid">{p.label}</span><button aria-label="Share">{svgIcon(<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" />, 2)}</button><span className="pright"><button aria-label="Menu" data-menu>{svgIcon(<path d="M4 7h16M4 12h16M4 17h16" />, 2.3)}</button></span></div></header>
    <section className="phero p-N bg-library"><div className="in"><span className="billno">{p.label}</span><h1 style={{ fontSize: (short || title).length > 80 ? 24 : 30 }}>{short || title}</h1><div className="psub">{nth(p.c)} Congress · {congLabel(p.c)}</div>
      <div className="pchips"><span>{st}</span>{pa ? <span>{pa}</span> : null}{law ? <span>{law}</span> : null}</div></div></section>
    <div className="wrap">
      <div className="glance">
        <Glance label="Status" val={stc === 'Yes' ? 'Law' : stc === 'No' ? 'Vetoed' : done + '/5'} sub={st} hot={stc === 'No'} />
        {cos == null ? <Glance label="Topic" val={(pa || '—').split(' ')[0]} sub={pa || ''} hot={false} /> : <Glance label="Co-sponsors" val={ord(cos)} sub={cs.length ? cs.map((x) => `${x[1]} ${x[0]}`).join(' · ') : 'none'} hot={false} />}
        {lob ? <Glance label="Groups lobbied" val={ord(lob.n)} sub="on this bill" hot={false} /> : votes.length || p.c >= 108 ? <Glance label="Roll calls" val={String(votes.length)} sub="recorded votes" hot={false} /> : <Glance label="Signed" val={ms.L ? ms.L.slice(0, 4) : '—'} sub={law ? law.replace('Public Law ', 'P.L. ') : ''} hot={false} />}
      </div>
      <div className="wbar"><button className="wbtn">{svgIcon(<><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></>, 1.9)}<span>Watch this bill</span><span className="probadge">PRO</span></button></div>
      <Sec title="Where it stands"><div className="group pad"><div className="steps">{steps.map(([l, d], i) => <div key={i} className={`step ${d ? 'on' : ''} ${l === 'Vetoed' ? 'veto' : ''}`}><i /><b>{l}</b><span>{d === '?' ? 'Yes' : d ? fmtISO(d) : '—'}</span></div>)}</div>
        {la?.[1] ? <p className="s" style={{ margin: '12px 0 0', fontSize: 14, color: 'var(--soft)' }}>Latest: {la[1]} ({fmtISO(la[0])})</p> : null}</div></Sec>
      <RepVotes k={k} env={env} />
      {sum && <Sec title="What it does" cap={<Cap>Summary by the nonpartisan Congressional Research Service, shortened.</Cap>}><div className="group pad"><p className="bio">{sum}</p></div></Sec>}
      {short && title !== short && <Sec title="Official title"><div className="group pad"><p className="bio">{title}</p></div></Sec>}
      <div className="sec"><div className="sh"><h2>Who&apos;s behind it</h2></div><div className="group">{spRow}</div>
        {cs.length > 0 && <><div className="group pad" style={{ marginTop: 10 }}><div className="stack">{cs.map(([x, n]) => <span key={x} style={{ width: n / cos * 100 + '%', background: `var(--${x})` }} />)}</div><div className="mini-legend" style={{ marginTop: 8 }}>{cs.map(([x, n]) => <span key={x}><i style={{ background: `var(--${x})` }} />{n} {PN[x]}{n > 1 ? 's' : ''}</span>)}</div></div><div className="cap">Co-sponsors by party.</div></>}</div>
      {votes.length > 0 && <Sec title="How Congress voted"><div className="group">{votes.map((v: any[], i: number) => <div className="item" key={i}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{v[5]}</b><span className={'cast ' + ((/fail|reject|not (agreed|sustained|passed)/i.test(v[4]) ? false : /pass|agreed|adopted|confirmed/i.test(v[4]) ? true : v[2] > v[3]) ? 'Yes' : 'No')}>{v[2]}–{v[3]}</span></div><p className="s" style={{ color: 'var(--soft)', fontSize: 14, margin: '4px 0 8px' }}>{v[0] === 'H' ? 'House' : 'Senate'} · {fmtISO(v[1])}{v[4] ? ' · ' + v[4] : ''}</p><div className="pbars">{pb('Republicans', v[6].R)}{pb('Democrats', v[6].D)}{pb('Independents', v[6].I)}</div></div>)}</div></Sec>}
      {lob && <Sec title="Who lobbied on it" cap={<Cap>Biggest spenders among them. Reports don&apos;t say which side a group was on.</Cap>}><div className="group pad"><div className="bigline"><b>{ord(lob.n)}</b><span>organizations named it in lobbying reports, {L?.periods}</span></div></div><div className="group" style={{ marginTop: 10 }}>{lob.top.map((c: string, i: number) => { const id = G ? clientIdOf(G, c) : undefined; const T = id ? 'button' : 'div'; return <T key={i} className="row plain" {...(id ? { 'data-lob': id } : {})} style={id ? {} : { cursor: 'default' }}><span className="rank" style={{ fontSize: 18 }}>{i + 1}</span><span className="t">{c}</span>{id ? <Chev /> : <span />}</T>; })}</div></Sec>}
      {com?.length > 0 && <Sec title="Committees"><div className="group">{com.map((c: string, i: number) => { const id = G && commFor(G, c.replace(/ Committee$/, ''), p.ty[0] === 's' ? 'S' : 'H'); return id ? <button key={i} className="row plain" data-com={id} style={{ gridTemplateColumns: '1fr auto' }}><span className="t">{c}</span><Chev /></button> : <div key={i} className="row kv"><span className="v" style={{ textAlign: 'left' }}>{c}</span></div>; })}</div></Sec>}
      <div className="sec"><div className="group"><A href={`https://www.congress.gov/bill/${nth(p.c)}-congress/${BURL[p.ty]}/${p.n}`}>Full text and every action on Congress.gov</A></div></div>
      <div className="note">{p.c < 108 ? 'From the Congressional Bills Project (Adler and Wilkerson), which covers bills from 1947 to 2002.' : `From GovInfo bill records, Congressional Research Service summaries, Voteview roll calls${lob ? ' and lobbying reports' : ''}.`}</div>
    </div></>;
}
void ICO_PN;
