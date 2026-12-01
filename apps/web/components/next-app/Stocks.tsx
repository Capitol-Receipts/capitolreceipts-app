import { useMemo, useState } from 'react';
import { Mem } from '../../lib/next-app/member';
import { useLoaded } from './NextApp';
import { PNav } from './Rankings';

const Chev = () => <svg className="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" /></svg>;

export default function Stocks({ list, onBack }: { list: Mem[]; onBack: () => void }) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(60);
  const meta = useLoaded<{ key: string; value: Record<string, string[]> }>('app_meta?select=key,value&key=eq.tick_ind');
  const ind = meta?.[0]?.value || {};
  const by = useMemo(() => {
    const o: Record<string, { n: number; mem: Set<string>; name: string }> = {};
    list.forEach((m) => (m.trades || []).forEach((t: any[]) => { if (!t[2]) return; const x = (o[t[2]] = o[t[2]] || { n: 0, mem: new Set(), name: t[3] }); x.n++; x.mem.add(m.id); }));
    return o;
  }, [list]);
  const ql = q.trim().toLowerCase();
  const rows = Object.entries(by).filter(([k, v]) => !ql || k.toLowerCase() === ql || (v.name || '').toLowerCase().includes(ql)).sort((a, b) => b[1].mem.size - a[1].mem.size || b[1].n - a[1].n);
  return (
    <div id="app" role="main" tabIndex={-1}>
      <PNav title="Stocks" onBack={onBack} />
      <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 10px)' }}>
        <div className="lbanner bg-dusk pghero"><h1 tabIndex={-1}>Stocks Congress trades</h1><span>Every company stock that current members reported buying or selling since January 2025, ranked by how many members traded it.</span></div>
        <div className="sfield"><input id="sq2" className="search" type="search" placeholder="Search a ticker or company" value={q} onChange={(e) => { setQ(e.target.value); setLimit(60); }} aria-label="Search stocks" /></div>
        <section className="sec"><div className="group">{rows.slice(0, limit).map(([k, v], i) => (
          <button className="row" key={k} data-stock={k} style={{ gridTemplateColumns: 'auto 1fr auto auto' }}>
            <span className="rank">{i + 1}</span>
            <span style={{ minWidth: 0 }}><span className="t">{k}</span><br /><span className="s">{((ind[k] && ind[k][1]) || v.name || '').slice(0, 60)}</span></span>
            <span className="val">{v.mem.size} member{v.mem.size > 1 ? 's' : ''}<small> · {v.n} trades</small></span><Chev />
          </button>))}</div>
          {rows.length > limit && <button className="more" onClick={() => setLimit(limit + 60)}>Show more</button>}
        </section>
      </div>
    </div>
  );
}
