import { useEffect, useMemo, useState } from 'react';
import { Icon } from './Icon';
import { dbAll, dbGet } from '../../lib/next-app/db';
import { ST, fmtISO } from '../../lib/next-app/format';
import { store } from '../../lib/next-app/store';

/* React version of the app, built to look identical to the current one. It reuses the same CSS files and class names,
   so every screen is checked by putting it next to the live screen. Preview only: lives at /next. */

type Member = { id: string; chamber: string; party: string; delegate?: boolean };
type Data = { members: Member[]; nomCount: number; asOf: string };

const TRIES = ['Pelosi', 'Texas', 'H.R. 1', 'Pfizer', 'Agriculture', 'Cuellar', 'Lincoln', 'Realtors'];
const SCOPES: [string, string, string | null][] = [['All', 'Everything', null], ['Congress', 'Congress', 'congress'], ['Senate', 'Senate', 'senate'], ['House', 'House', 'house'], ['Appointees', 'Appointees', 'appointees'], ['History', 'History', 'history']];
const BROWSE: [string, string, string, string, (d: Data) => string][] = [
  ['Senate', 't-blue', 'tSenate', 'Senators', (d) => `${d.members.filter((m) => m.chamber === 'Senate').length} in office`],
  ['House', 't-red', 'tHouse', 'House', (d) => `${d.members.filter((m) => m.chamber === 'House').length} members`],
  ['bills', 't-violet', 'tBills', 'Bills & laws', () => 'Since 2003'],
  ['lobbying', 't-amber', 'tLobbying', 'Lobbying', () => 'Who pays'],
  ['committees', 't-teal', 'tCommittees', 'Committees', () => 'Who oversees what'],
  ['Appointees', 't-slate', 'tAppointees', 'Appointees', (d) => `${d.nomCount} confirmed`],
  ['ethics', 't-rose', 'tEthics', 'Ethics reviews', () => 'House Ethics'],
  ['History', 't-ink', 'tHistory', 'History', () => 'Since 1789'],
];
const TABS: [string, string][] = [['home', 'Home'], ['search', 'Search'], ['rankhub', 'Rankings'], ['stockstab', 'Stocks'], ['menu', 'Menu']];

function useData(): Data | null {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const [rows, noms, meta] = await Promise.all([
        dbAll<{ lite: Member }>('members?select=lite&order=ord'),
        dbAll<{ data: unknown }>('nominations?select=data&order=ord'),
        dbGet<{ key: string; value: any }[]>('app_meta?select=key,value&key=in.(asOf)'),
      ]);
      const asOf = Object.values(meta.find((r) => r.key === 'asOf')?.value || {}).filter((v: any) => /^\d{4}-\d\d-\d\d/.test(v || '')).sort().pop() as string;
      if (live) setD({ members: rows.map((r) => r.lite), nomCount: noms.length, asOf });
    })().catch(() => {});
    return () => { live = false; };
  }, []);
  return d;
}

function Home({ data }: { data: Data | null }) {
  const [zip, setZip] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { setZip(store.get('zip', '')); }, []);
  const parties = useMemo(() => {
    const c: Record<string, number> = { D: 0, R: 0, I: 0 };
    (data?.members || []).forEach((m) => { c[m.party] = (c[m.party] || 0) + 1; });
    return c;
  }, [data]);
  const states = Object.entries(ST).sort((a, b) => a[1].localeCompare(b[1]));
  const find = async () => {
    const v = zip.replace(/\D/g, '');
    if (v.length !== 5) return setMsg('Enter all 5 digits of your ZIP code.');
    setMsg('Looking up ' + v + '…');
    try {
      const r = await dbGet<{ state: string; districts: number[] }[]>(`zip_districts?zip=eq.${encodeURIComponent(v)}&select=state,districts`);
      if (!r[0]) return setMsg('We couldn’t find that ZIP code. Check it, or pick your state below.');
      store.set('home', r[0].state); store.set('dist', r[0].districts); store.set('zip', v);
      setMsg('');
    } catch { setMsg('Couldn’t reach the server. Check your connection and try again.'); }
  };
  return (
    <div className="wrap home">
      <div className="homehero bg-capfull">
        <header className="brandbar hashamb">
          <button className="hamb" aria-label="Open menu"><Icon n="hamb" /></button>
          <div className="logo"><Icon n="logo" /><i className="logo-div" aria-hidden="true" />Capitol Receipts</div>
          {data?.asOf && <span className="asof">Updated {fmtISO(data.asOf)}</span>}
        </header>
        <h1 className="hello">Who&apos;s in Congress, who pays them, and how they vote.</h1>
        <button className="langbtn notr">Español</button>
      </div>
      <div className="shead">
        <div className="sbar"><label className="sfield"><Icon n="search" /><input id="q" type="search" placeholder="Search people, bills, groups, committees" aria-label="Search" autoComplete="off" enterKeyHint="search" /></label></div>
        <div className="scopes">{SCOPES.map(([k, l, ic]) => <button key={k} aria-pressed={k === 'All'}>{ic && <Icon n={ic} />}{l}</button>)}</div>
      </div>
      <section className="sec smzip">
        <div className="pick">
          <div><b>Who represents you?</b><span>Enter your ZIP code to see your two senators and your member of the House.</span></div>
          <div className="ziprow">
            <input id="zip" className="zipin" type="text" inputMode="numeric" maxLength={5} autoComplete="postal-code" placeholder="Your ZIP code" value={zip} onChange={(e) => setZip(e.target.value)} aria-label="ZIP code" />
            <button className="zipgo" onClick={find}>Find</button>
          </div>
          <div id="zipmsg" className="zipmsg" role="status">{msg}</div>
          <details className="orstate"><summary>Or pick your state instead</summary>
            <select className="select" id="home" aria-label="Your state" defaultValue="" onChange={(e) => { store.set('home', e.target.value); store.set('zip', ''); store.set('dist', null); }}>
              <option value="">Choose state</option>
              {states.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </details>
        </div>
      </section>
      <section className="sec"><div className="sh"><h2>Browse</h2></div>
        <div className="bgrid">
          {BROWSE.map(([k, cls, ic, label, sub]) => (
            <button key={k} className={'btile ' + cls}><span className="bti"><Icon n={ic} /></span><b>{label}</b><span>{data ? sub(data) : ' '}</span></button>
          ))}
        </div>
      </section>
      <section className="sec"><div className="sh"><h2>By party</h2><button>Compare</button></div>
        <div className="ptiles">
          {([['D', 'Democrats'], ['R', 'Republicans'], ['I', 'Independents']] as const).map(([p, n]) => (
            <button key={p} className={'ptile p-' + p}><span className="pbadge sm">{p}</span><b>{data ? parties[p] : ''}</b><span>{n}</span></button>
          ))}
        </div>
      </section>
      <section className="sec"><div className="sh"><h2>Try searching</h2></div>
        <div className="tries">{TRIES.map((t, i) => <button key={t}><Icon n={'try' + i} />{t}</button>)}</div>
      </section>
    </div>
  );
}

export default function NextApp() {
  const data = useData();
  return (
    <>
      <div id="app" role="main" tabIndex={-1}><Home data={data} /></div>
      <nav className="tabbar" aria-label="Main">
        <div className="in" id="tabbar">
          {TABS.map(([k, l]) => <button key={k} aria-current={k === 'home' ? 'page' : 'false'}><Icon n={'tab_' + k} />{l}</button>)}
        </div>
      </nav>
      <div id="sheet" className="sheet" hidden><div className="panel" id="panel" role="dialog" aria-modal="true" /></div>
    </>
  );
}
