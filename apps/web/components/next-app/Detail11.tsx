// Executive-branch trades (port of exec.js): list of officials and one official's reports.
import { useEffect, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO } from '../../lib/next-app/format';
import { Env } from './Detail';
import { Chev } from './MemberTabs';
import { Shell } from './Detail9';

type Filer = { name: string; title: string; agency?: string; trades: any[][]; reports: any[][]; tot?: any; scan?: boolean; slug: string; display: string; n: number; buys: number; sells: number; lo: number; hi: number };
const slugOf = (n: string) => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nameOf = (n: string) => { const [l, f] = String(n || '').split(/,\s*/); return f ? `${f} ${l}` : String(n || ''); };
let CACHE: { filers: Filer[]; asOf?: string } | null = null;
function useXT() {
  const [d, setD] = useState(CACHE), [err, setErr] = useState(false);
  useEffect(() => {
    if (CACHE) return;
    dbGet<{ key: string; value: any }[]>('app_meta?select=key,value&key=eq.exec_trades').then((r) => {
      const v = r[0]?.value || {};
      const filers: Filer[] = (v.filers || []).map((f: any) => { const t = f.tot || {}; const display = nameOf(f.name); return { ...f, slug: slugOf(display), display, n: t.n || f.trades.length, buys: t.buys || 0, sells: t.sells || 0, lo: t.lo || 0, hi: t.hi || 0, scan: !!f.scan }; });
      CACHE = { filers, asOf: v.asOf }; setD(CACHE);
    }).catch(() => setErr(true));
  }, []);
  return { d, err };
}
const dateOf = (d?: string) => !d ? 'Date unclear' : d.length === 7 ? new Date(d + '-15').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : fmtISO(d);
const kind = (k: string) => k === 'Buy' ? 'Bought' : k === 'Exchange' ? 'Exchanged' : 'Sold';
const Bigline = ({ b, children }: { b: string; children: React.ReactNode }) => <div className="bigline"><b>{b}</b><span>{children}</span></div>;

export function ExecTradesPage({ env }: { env: Env }) {
  const { d, err } = useXT();
  if (!d) return <Shell title="Executive branch trades" bg="bg-dusk" env={env}><div className="empty">{err ? "Couldn’t load these reports. Try again later." : "Loading…"}</div></Shell>;
  const tot = d.filers.reduce((v, f) => v + f.n, 0);
  return <Shell title="Executive branch trades" bg="bg-dusk" env={env}>
    <div className="group pad"><Bigline b={ord(tot)}>trades reported by the President and {d.filers.length - 1} Senate-confirmed officials since January 2025</Bigline>
      <p className="s" style={{ margin: '8px 0 0' }}>Officials must report stock and bond trades within 45 days on OGE Form 278-T. This lists every report the Office of Government Ethics has posted publicly. Amounts are reported in ranges.</p></div>
    <div className="sec"><div className="group">{d.filers.map((f) => <button key={f.slug} className="row plain" data-xtr={f.slug} style={{ gridTemplateColumns: '1fr auto auto' }}><span style={{ minWidth: 0 }}><span className="t">{f.display}</span><br /><span className="s">{f.title}{f.agency && f.agency !== 'White House Office' ? ' · ' + f.agency : ''}</span></span><span className="val" style={{ fontSize: 16 }}>{ord(f.n)}</span><Chev /></button>)}</div>
      <div className="cap">Most trades first. Reports posted by OGE through {d.asOf ? fmtISO(d.asOf) : 'today'}. The President’s reports are scanned paper; see each official’s page for how they were read.</div></div>
  </Shell>;
}

export function ExecTradesOne({ slug, env }: { slug: string; env: Env }) {
  const { d, err } = useXT();
  const [lim, setLim] = useState(60);
  const f = d?.filers.find((x) => x.slug === slug);
  if (!d) return <Shell title="Trades" bg="bg-dusk" env={env}><div className="empty">{err ? "Couldn’t load these reports. Try again later." : "Loading…"}</div></Shell>;
  if (!f) return <Shell title="Trades" bg="bg-dusk" env={env}><div className="empty">Not found.</div></Shell>;
  const Rep = ({ r, scan }: { r: any[]; scan?: boolean }) => <a className="row plain" href={r[1]} target="_blank" rel="noopener" style={{ gridTemplateColumns: scan ? '1fr auto auto' : '1fr auto' }}>
    <span style={{ minWidth: 0 }}><span className="t">Report posted {fmtISO(r[0])}</span><br /><span className="s">{scan ? (r[2] ? `${ord(r[4] || 0)} purchases · ${ord(r[5] || 0)} sales` : 'Scanned image, not readable here yet') : r[2] ? `${ord(r[2])} trades${r[3] && r[4] != null ? `: ${ord(r[4])} purchases, ${ord(r[5])} sales, ${M(r[6])}–${M(r[7])}` : ''}` : r[3] ? 'Scanned image; open to see the trades' : 'No trades listed'}</span></span>
    {scan && <span className="val" style={{ fontSize: 14, textAlign: 'right' }}>{r[2] ? <>{ord(r[2])} trades<br />{M(r[6] || 0)}–{M(r[7] || 0)}</> : null}</span>}<Chev /></a>;
  return <Shell title={f.display} bg="bg-dusk" env={env} sub={f.title + (f.agency ? ' · ' + f.agency : '')}>
    <div className="group pad"><Bigline b={ord(f.n)}>trades reported since January 2025: {ord(f.buys)} purchases, {ord(f.sells)} sales, worth {M(f.lo)}–{M(f.hi)} in total</Bigline></div>
    {f.scan ? <>
      <div className="group pad" style={{ marginTop: 12 }}><p className="s" style={{ margin: 0 }}>These reports were filed on paper and scanned. Counts and amounts were read from the scans automatically and matched to the official ranges. The scans are too rough to list every trade by name, so each report below links to the original.</p></div>
      <div className="sec"><div className="sh"><h2>Reports</h2></div><div className="group">{f.reports.map((r, i) => <Rep key={i} r={r} scan />)}</div></div>
    </> : <>
      <div className="sec"><div className="sh"><h2>Trades</h2></div><div className="group">{f.trades.slice(0, lim).map((t, i) => <div key={i} className="row plain" style={{ gridTemplateColumns: '1fr auto', cursor: 'default' }}><span style={{ minWidth: 0 }}><span className="t">{t[2] ? <><b>{t[2]}</b> · </> : null}{t[3]}</span><br /><span className="s">{kind(t[1])} · {dateOf(t[0])}</span></span><span className="val" style={{ fontSize: 14, textAlign: 'right' }}>{t[4] ? (t[5] ? `${M(t[4])}–${M(t[5])}` : `Over ${M(t[4] - 1)}`) : 'Amount unclear'}</span></div>)}</div>
        {f.trades.length > lim && <button className="more" onClick={() => setLim(lim + 200)}>Show {ord(Math.min(200, f.trades.length - lim))} more</button>}</div>
      <div className="sec"><div className="sh"><h2>Original reports</h2></div><div className="group">{f.reports.map((r, i) => <Rep key={i} r={r} />)}</div></div>
    </>}
    <div className="cap" style={{ padding: '0 16px' }}>Source: OGE Form 278-T periodic transaction reports posted by the U.S. Office of Government Ethics.</div>
  </Shell>;
}
