// PACs and companies lists (ports of pacs.js pacsScreen and companies.js companiesScreen).
import { useEffect, useMemo, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { loadCompanies, loadHist } from '../../lib/next-app/hist';
import { Env } from './Detail';
import { Shell } from './Detail9';
import { Chev } from './MemberTabs';

const hit = (s: string, q: string) => s.toLowerCase().includes(q);

export function PacsPage({ env }: { env: Env }) {
  const [H, setH] = useState<any>(null);
  const [mode, setMode] = useState('cur'), [q, setQ] = useState(''), [type, setType] = useState('All'), [lim, setLim] = useState(60);
  useEffect(() => { loadHist().then(setH).catch(() => {}); }, []);
  const { list, total, types, mx, amt } = useMemo(() => {
    const amt = (p: any) => mode === 'cur' ? (p.curT || 0) : p.tot;
    if (!H?.pacs) return { list: [] as [string, any][], total: 0, types: [] as string[], mx: 1, amt };
    const ql = q.trim().toLowerCase();
    let l = Object.entries<any>(H.pacs);
    const types = [...new Set(l.map(([, p]) => p.cat).filter(Boolean))].sort() as string[];
    if (ql) l = l.filter(([, p]) => hit(p.n + ' ' + (p.fn || ''), ql));
    if (type !== 'All') l = l.filter(([, p]) => p.cat === type);
    l.sort((a, b) => amt(b[1]) - amt(a[1]));
    return { list: l, total: l.length, types, mx: l.length ? Math.max(1, amt(l[0][1])) : 1, amt };
  }, [H, mode, q, type]);
  return <Shell title="PACs" bg="bg-capitol" env={env} sub="Political action committees pool money from companies, unions and interest groups and give it to candidates.">
    {!H ? <div className="calm">Loading PAC records…</div> : <>
      <div className="sfield" style={{ marginBottom: 12 }}><input value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} placeholder="Search PACs" aria-label="Search PACs" /></div>
      <div className="seg" style={{ marginBottom: 12 }}><button aria-pressed={mode === 'cur'} onClick={() => setMode('cur')}>This cycle</button><button aria-pressed={mode === 'all'} onClick={() => setMode('all')}>All time</button></div>
      <div className="chipsrow" style={{ marginBottom: 12 }}>{['All', ...types].map((t) => <button key={t} aria-pressed={type === t} onClick={() => { setType(t); setLim(60); }}>{t === 'All' ? 'All types' : t}</button>)}</div>
      <div className="sh"><h2>{type !== 'All' ? type : 'Biggest givers'}</h2><span className="cap" style={{ padding: 0 }}>{ord(total)}</span></div>
      <div className="group tbl">{list.slice(0, lim).map(([id, p], i) => <button key={id} className="row" data-pac={id} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}><span className="rank">{i + 1}</span><span style={{ minWidth: 0 }}><span className="t">{p.n}</span><br /><span className="s">{p.cat}</span></span><span className="tx ttype"><em>{p.cat}</em></span><span className="tx tbar"><i style={{ width: (amt(p) / mx * 100).toFixed(1) + '%' }} /></span><span className="val">{M(amt(p))}</span><Chev /></button>)}{!list.length && <div className="empty">No PACs match.</div>}</div>
      {list.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}</>}
  </Shell>;
}

export function CompaniesPage({ env }: { env: Env }) {
  const [idx, setIdx] = useState<any[] | null>(null);
  const [q, setQ] = useState(''), [lim, setLim] = useState(60);
  useEffect(() => { loadCompanies().then((r: any) => setIdx(r.rows)).catch(() => {}); }, []);
  const ql = q.trim().toLowerCase();
  const list = useMemo(() => idx ? idx.filter((c) => !ql || hit(c.name, ql) || (c.tickers || []).some((t: string) => t.toLowerCase() === ql)) : [], [idx, ql]);
  return <Shell title="Companies" bg="bg-old" env={env} sub="Everything the public record shows about a company and Congress in one place: its PAC, its lobbying, its employees' donations, who in Congress trades its stock, and its federal contracts.">
    <div className="sfield" style={{ marginTop: 14 }}><input className="search" type="search" placeholder="Search a company or stock ticker" value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} aria-label="Search companies" /></div>
    {!idx ? <div className="calm">Loading companies…</div> : <section className="sec"><div className="sh"><h2>{ql ? 'Matching companies' : 'Most involved in Washington'}</h2><span className="cap" style={{ padding: 0 }}>{ord(list.length)}</span></div>
      <div className="group tbl tco">{list.slice(0, lim).map((c, i) => <button key={c.id} className="row" data-co={c.id} style={{ gridTemplateColumns: 'auto 1fr auto' }}><span className="rank">{i + 1}</span><span style={{ minWidth: 0 }}><span className="t">{c.name}</span>{(c.tickers || []).length ? <><br /><span className="s">{c.tickers.join(' · ')}</span></> : null}</span><span className="tx ttick">{(c.tickers || []).slice(0, 2).join(' · ')}</span><span className="tx tnum">{+c.lobS ? M(+c.lobS) : '—'}</span><span className="tx tnum">{+c.pacT ? M(+c.pacT) : '—'}</span><span className="tx tnum">{+c.trN ? ord(+c.trN) : '—'}</span><Chev /></button>)}{!list.length && <div className="empty">No companies match.</div>}</div>
      {list.length > lim && <button className="more" onClick={() => setLim(lim + 60)}>Show more</button>}
      <div className="cap">Ranked by combined lobbying spending, PAC giving and stock trades by members of Congress.</div></section>}
  </Shell>;
}
