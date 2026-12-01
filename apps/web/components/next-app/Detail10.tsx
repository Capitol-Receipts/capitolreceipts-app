import { takeInit } from './navinit';
// Bills & laws browser (port of nav.js billsScreen, billCard, billStats).
import { useState } from 'react';
import { ord } from '../../lib/next-app/elections';
import { fmtISO } from '../../lib/next-app/format';
import { Hist, bkParse, billStatus, congLabel, initialsOf } from '../../lib/next-app/hist';
import { billKey, billName, pct } from '../../lib/next-app/member';
import { Env, Loading, initialsFace, useHP } from './Detail';
import { CAT, Face } from './Member';
import { PNav } from './Rankings';

const key119 = (b: string) => { const m = billKey(b).match(/^(HR|S|HJRES|SJRES)(\d+)$/); return m ? `119-${m[1].toLowerCase()}-${m[2]}` : null; };
function sponsor(b: any[], env: Env, H: Hist) {
  const id = b[2], m = env.byId[id], h: any = !m && H.HP[id];
  const pt: string = m ? m.party : h ? (h.pc || 'N') : ((b[3] || '').match(/\[([DRI])-/) || [])[1] || 'N';
  const nm = m ? m.name : h ? h.n : (b[3] || '').replace(/\s*\[.*$/, '').replace(/^(Rep|Sen)\.\s*/, '').replace(/^(\w[^,]*),\s*(.*)$/, '$2 $1');
  const where = ((b[3] || '').match(/\[[DRI]-([A-Z]{2})/) || [])[1] || '';
  const fc = m ? <Face m={m} size={26} /> : h ? initialsFace(h.initials || initialsOf(h.n), h.pc === 'N' ? 'nomf' : 'ring-' + h.pc, 26) : <span className={'face fb ring-' + pt} style={{ width: 26, height: 26, fontSize: 10 }}>{(nm || '?').split(' ').map((w: string) => w[0]).slice(0, 2).join('')}</span>;
  return { pt, nm, where, fc };
}
const Check = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L19 7" /></svg>;
const Cross = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>;

function BillCard({ k, H, env, extra }: { k: string; H: Hist; env: Env; extra?: React.ReactNode }) {
  const b = H.bills[k], p = bkParse(k); if (!b) return null;
  const [st, cls] = billStatus(b); const ms = b[10] || {};
  const when = ms.L ? fmtISO(ms.L) : ms.V ? fmtISO(ms.V) : ms.P ? fmtISO(ms.P) : b[4] ? fmtISO(b[4]) : '';
  const sp = sponsor(b, env, H);
  return <button className="bcard" data-bk={k}><span className="bctop"><span className="bnum">{p.label}</span><span className={'bst s-' + (cls || 'off')}>{cls === 'Yes' ? Check : cls === 'No' ? Cross : null}{st}{when ? ` · ${when}` : ''}</span></span>
    <span className="btitle">{b[1] || b[0]}</span>{extra}
    <span className="bspon">{sp.fc}<span>{sp.nm || 'Sponsor not listed'}{sp.pt && sp.pt !== 'N' ? <> <em className={'p-' + sp.pt}>{sp.pt}{sp.where ? '-' + sp.where : ''}</em></> : null}</span>{b[5] ? <small>{ord(b[5])} co-sponsor{b[5] === 1 ? '' : 's'}</small> : null}</span></button>;
}

function Stats({ keys, mode, bcong, H, env }: { keys: string[]; mode: string; bcong: string | number; H: Hist; env: Env }) {
  const bs = keys.map((k) => H.bills[k]).filter(Boolean);
  const pc = { D: 0, R: 0, O: 0 }; bs.forEach((b) => { const t = sponsor(b, env, H).pt; pc[(t === 'D' || t === 'R' ? t : 'O') as 'D' | 'R' | 'O']++; });
  const days = bs.map((b) => b[10] && b[10].L && b[4] ? (+new Date(b[10].L) - +new Date(b[4])) / 864e5 : null).filter((x): x is number => x != null && x >= 0).sort((a, b) => a - b);
  const med = days.length ? Math.round(days[days.length >> 1]) : null;
  const cos = bs.filter((b) => b[5] >= 10).length;
  const tiles: [string, string, string, string][] = [];
  tiles.push(['votes', mode === 'lobbied' ? 'Bills lobbied on' : mode === 'veto' ? 'Vetoes' : 'Laws', ord(bs.length), mode === 'laws' && bcong !== 'All' ? congLabel(+bcong) : mode === 'new' ? 'this Congress (2025–26)' : mode === 'veto' ? 'since 2003' : 'this Congress']);
  if (mode === 'veto') tiles.push(['ethics', 'Overridden by Congress', ord(bs.filter((b) => b[10].L || b[11]).length), 'became law anyway']);
  else if (med != null) tiles.push(['confirm', 'Typical time to become law', med >= 60 ? `${Math.round(med / 30.4)} months` : `${med} days`, 'from introduction to signing']);
  tiles.push(['influence', 'Broad support', ord(cos), 'with 10 or more co-sponsors']);
  return <section className="sec dash wide billdash"><div className="bdgrid">
    {tiles.map(([c, k, v, s]) => <div key={k} className={'dstat c-' + c}><span className="dic">{CAT[c].icon}</span><span className="dk">{k}</span><b className="dv">{v}</b><span className="ds">{s}</span></div>)}
    {pc.D + pc.R > 0 && <div className="bsplit"><div className="boph"><b>Who wrote them</b><span>by the sponsor's party</span></div><div className="bopbar">{pc.D ? <span className="bseg p-D" style={{ flex: pc.D }}>{pc.D}</span> : null}{pc.O ? <span className="bseg p-I" style={{ flex: pc.O }}>{pc.O >= bs.length / 20 ? pc.O : ''}</span> : null}{pc.R ? <span className="bseg p-R" style={{ flex: pc.R }}>{pc.R}</span> : null}</div>
      <div className="bopk"><span><i className="p-D" />Democrats {pct(pc.D / (bs.length || 1), 0)}</span><span><i className="p-R" />Republicans {pct(pc.R / (bs.length || 1), 0)}</span>{pc.O ? <span><i className="p-I" />Other {pc.O}</span> : null}</div></div>}
  </div></section>;
}

export function BillsPage({ env }: { env: Env }) {
  const { H, L } = useHP();
  const [mode, setMode] = useState(takeInit('bmode', 'lobbied')), [q, setQ] = useState(''), [bcong, setBcong] = useState<string | number>(119), [lim, setLim] = useState(60);
  if (!H) return <Loading what="bill records" onBack={env.onBack} />;
  const ql = q.trim().toLowerCase();
  const K = Object.keys(H.bills);
  const lawDate = (k: string) => H.bills[k][10].L || '';
  type It = { k: string | null; b?: string; n?: number };
  let list: It[] = [], cap = '';
  if (mode === 'lobbied') {
    const rows = Object.entries((L?.bills || {}) as Record<string, { n: number }>).sort((a, b) => b[1].n - a[1].n);
    list = rows.map(([b, x]) => ({ k: key119(b), b, n: x.n }));
    cap = `Bills named in the most lobbying reports, ${L?.periods || ''}.`;
  } else if (mode === 'new') { list = K.filter((k) => k.startsWith('119-') && H.bills[k][10].L).sort((a, b) => lawDate(b).localeCompare(lawDate(a))).map((k) => ({ k })); cap = 'Bills signed into law in the current Congress, newest first.'; }
  else if (mode === 'laws') { list = K.filter((k) => H.bills[k][10].L && (bcong === 'All' || bkParse(k).c === +bcong)).sort((a, b) => lawDate(b).localeCompare(lawDate(a))).map((k) => ({ k })); cap = 'Every bill and joint resolution that became law, from GovInfo records.'; }
  else { list = K.filter((k) => H.bills[k][10].V).sort((a, b) => (H.bills[b][10].V || '').localeCompare(H.bills[a][10].V || '')).map((k) => ({ k })); cap = 'Bills the President vetoed since 2003. "Became law" means Congress overrode the veto.'; }
  const has = (k: string | null) => !!(k && H.bills[k]);
  const qn = ql.replace(/[.\s]/g, '');
  if (ql) list = list.filter((x) => mode === 'lobbied' && !has(x.k) ? (x.b || '').toLowerCase().includes(ql) : has(x.k) && ((H.bills[x.k!][1] || H.bills[x.k!][0] || '') + ' ' + H.bills[x.k!][0]).toLowerCase().includes(ql) || (has(x.k) && bkParse(x.k!).label.toLowerCase().replace(/[.\s]/g, '').includes(qn)));
  const congs = Array.from({ length: 40 }, (_, i) => 119 - i);
  const mx = mode === 'lobbied' ? Math.max(1, ...list.slice(0, 1).map((x) => x.n || 0)) : 1;
  const lobExtra = (x: It) => <span className="blob"><span className="blobbar"><i style={{ width: ((x.n || 0) / mx * 100).toFixed(1) + '%' }} /></span><b>{ord(x.n || 0)}</b><small> groups lobbied on it</small></span>;
  const title = ({ lobbied: 'Most-lobbied bills', new: 'New laws', laws: bcong === 'All' ? 'Every law since 1947' : 'Laws from ' + congLabel(+bcong), veto: 'Vetoed bills' } as Record<string, string>)[mode];
  const cards = list.slice(0, lim).map((x, i) => mode === 'lobbied' ? (has(x.k) ? <BillCard key={i} k={x.k!} H={H} env={env} extra={lobExtra(x)} /> : <button key={i} className="bcard" data-bill={x.b}><span className="bctop"><span className="bnum">{x.b}</span></span><span className="btitle">{billName(x.b!)}</span>{lobExtra(x)}</button>) : <BillCard key={i} k={x.k!} H={H} env={env} />);
  return <>
    <PNav title="Bills & laws" onBack={env.onBack} />
    <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 8px)' }}>
      <div className="lbanner bg-library pghero"><h1>Bills & laws</h1><span>{ord(Object.keys(H.bills).length)} bills since 2003, and every law since 1947.</span></div>
      <div className="seg bseg4" role="group" style={{ marginTop: 14 }}>{[['lobbied', 'Most lobbied'], ['new', 'New laws'], ['laws', 'All laws'], ['veto', 'Vetoed']].map(([k, l]) => <button key={k} aria-pressed={k === mode} onClick={() => { setMode(k); setLim(60); }}>{l}</button>)}</div>
      {mode === 'laws' && <div className="chipsrow" style={{ marginTop: 10 }}>{['All', ...congs].map((c) => <button key={c} aria-pressed={String(c) === String(bcong)} onClick={() => { setBcong(c); setLim(60); }}>{c === 'All' ? 'All years' : congLabel(+c)}</button>)}</div>}
      {list.length > 0 && <Stats keys={list.map((x) => x.k!).filter((k) => has(k))} mode={mode} bcong={bcong} H={H} env={env} />}
      <input className="search" id="bq" type="search" placeholder="Search bill names or numbers" value={q} onChange={(e) => { setQ(e.target.value); setLim(60); }} aria-label="Search bills" autoComplete="off" style={{ marginTop: 14 }} />
      <section className="sec wide"><div className="sh"><h2>{title}</h2><span className="cap" style={{ padding: 0 }}>{ord(list.length)}</span></div>
        {cards.length > 0 && <div className={'lt-head lt-bills' + (mode === 'lobbied' ? ' ranked' : '')}>{mode === 'lobbied' && <span className="h-rk">#</span>}<span className="h-num">Number</span><span className="h-title">Bill</span><span className="h-st">Status</span>{mode === 'lobbied' && <span className="h-lob">Groups lobbying</span>}<span className="h-sp">Sponsor</span></div>}
        <div className={'bcards tbl' + (mode === 'lobbied' ? ' ranked' : '')}>{cards.length ? cards : <div className="empty">No bills match.</div>}</div>
        {list.length > lim && <button className="more" onClick={() => setLim(lim + 100)}>Show {Math.min(list.length - lim, 100)} more</button>}
        <div className="cap">{cap}</div></section>
    </div></>;
}
