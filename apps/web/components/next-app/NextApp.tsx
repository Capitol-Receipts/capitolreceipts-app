import { useEffect, useMemo, useState } from 'react';
import { Icon } from './Icon';
import Member from './Member';
import Results from './Results';
import { Explore } from './Explore';
import { createContext, useContext } from 'react';
const ScopeCtx = createContext<{ scope: string; setScope: (s: string) => void }>({ scope: 'All', setScope: () => {} });
import Rankings from './Rankings';
import Stocks from './Stocks';
import { Mem, enrich } from '../../lib/next-app/member';
import { dbAll, dbGet } from '../../lib/next-app/db';
import { ST, fmtISO } from '../../lib/next-app/format';
import { store } from '../../lib/next-app/store';
import { M, ord, Race, Cand, candImg, daysToElection, initials, lastName, leadPair, pc, raceName, pviText, resShort, resTagText, splitOf, toWatch } from '../../lib/next-app/elections';
import DetailRoute from './Routes';
import { loadEs, watchSpanish } from '../../lib/next-app/i18n';
import { Drawer, RailMenu } from './Drawer';
import { AuthProvider, useAuth } from '../../lib/next-app/auth';
import { AuthSheet } from './AuthSheet';
import { MyRepsPage, AccountPage } from './Account';
import { NAVINIT } from './navinit';

/* React version of the app, built to look identical to the current one. It reuses the same CSS files and class names,
   so every screen is checked by putting it next to the live screen. Preview only: lives at /next. */

type Member = { id: string; chamber: string; party: string; delegate?: boolean };
type Data = { members: Member[]; nomCount: number; asOf: string; asOfAll: Record<string, string> };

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
      if (live) setD({ members: rows.map((r) => r.lite), nomCount: noms.length, asOf, asOfAll: meta.find((r) => r.key === 'asOf')?.value || {} });
    })().catch(() => {});
    return () => { live = false; };
  }, []);
  return d;
}

type Trade = { first_seen: string; comm: unknown };
export function useLoaded<T>(path: string): T[] | null {
  const [v, setV] = useState<T[] | null>(null);
  useEffect(() => { let live = true; dbAll<any>(path).then((r) => live && setV(r as T[])).catch(() => {}); return () => { live = false; }; }, [path]);
  return v;
}

function CandFace({ c, size, byId }: { c: Cand; size: number; byId: Record<string, Member> }) {
  const m = c.bg ? byId[c.bg] : null;
  const prty = m ? m.party : pc(c.p);
  const st = { width: size + 'px', height: size + 'px' };
  if (m) return <img className={'face ring-' + prty} style={st} src={`/face/${m.id}.webp?v=1`} loading="lazy" decoding="async" alt="" />;
  const fb = <span className={'face fb ring-' + prty} style={{ ...st, fontSize: Math.round(size * 0.36) + 'px' }}>{initials(c.n)}</span>;
  if (!c.img) return fb;
  return <span className="cface" style={st}>{fb}<img className={'face ring-' + prty} style={st} src={candImg(c.img)} alt="" decoding="async" onLoad={(e) => { if (e.currentTarget.naturalWidth === 1) e.currentTarget.remove(); }} onError={(e) => e.currentTarget.remove()} /></span>;
}

function FeatCard({ r, byId }: { r: Race; byId: Record<string, Member> }) {
  const lead = leadPair(r);
  return (
    <button className="fcard">
      <span className="fk">{raceName(r)}</span>{' '}
      <span className="fm">
        {lead.map((c, i) => (
          <span key={c.n} style={{ display: 'contents' }}>
            {i === 1 && lead.length === 2 && <span className="fvs">vs</span>}
            <span className="fside"><CandFace c={c} size={58} byId={byId} /><b>{lastName(c.n)}</b><em className={'p-' + pc(c.p)}>{c.p === 'D' ? 'Dem.' : c.p === 'R' ? 'Rep.' : c.pl || 'Ind.'}{c.inc ? ' · inc.' : ''}</em></span>
          </span>
        ))}
      </span>{' '}
      <span className="ff">
        <span>{r.res ? resShort(r) : pviText(r.pvi)}</span>
        {r.res ? <span className={'rtag p-' + pc(r.res.p)}>{resTagText(r)}</span> : <b>{M(r.ot || 0)} <small>outside</small></b>}
      </span>
    </button>
  );
}

function ElectionsBlock({ races, byId }: { races: Race[] | null; byId: Record<string, Member> }) {
  const days = daysToElection();
  const house = races ? splitOf(races.filter((r) => r.o === 'H')) : null;
  const hasRes = !!races?.some((r) => r.res);
  return (
    <section className="sec elhome wide">
      <div className="sh"><h2>2026 elections</h2><button data-go="elections">All races</button></div>{' '}
      <div className="elhomegrid">
        <button className="elcard">
          {days < 0 ? (hasRes && house ? (
            <><span className="elk">Held Nov 3, 2026</span><b>Results</b><span className="eld">House: {house.D} Democratic, {house.R} Republican</span><span>Who won each race, which seats changed party, and the money behind them.</span></>
          ) : (
            <><span className="elk">Held Nov 3, 2026</span><b>Races</b><span className="eld">and the money</span></>
          )) : (
            <><span className="elk">Nov 3, 2026</span><b>{days} days</b><span className="eld">until Election Day</span></>
          )}
        </button>{' '}
        {races && toWatch(races, 3).map((r) => <FeatCard key={r.id} r={r} byId={byId} />)}
      </div>{' '}
    </section>
  );
}

function RadarTeaser({ feed }: { feed: Trade[] | null }) {
  if (!feed) return null;
  const wk = feed.filter((t) => Date.now() - new Date(t.first_seen).getTime() < 30 * 864e5);
  const c = wk.filter((t) => t.comm).length;
  return (
    <button className="rteaser">
      <span className="pfi"><Icon n="radar" /></span>
      <span><b>Conflict radar</b><span>{wk.length ? `${ord(wk.length)} trades flagged in the last 30 days${c ? `, ${c} tied to the member’s own committees` : ''}` : 'Trades tied to members’ own committees, and trades over $250K'}</span></span>
      <Icon n="chev" />
    </button>
  );
}

function ZipPicker({ wrapClass }: { wrapClass: string }) {
  const [zip, setZip] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { setZip(store.get('zip', '')); }, []);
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
    <section className={wrapClass}>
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
  );
}

function BrowseParty({ data }: { data: Data | null }) {
  const parties = useMemo(() => {
    const c: Record<string, number> = { D: 0, R: 0, I: 0 };
    (data?.members || []).forEach((m) => { c[m.party] = (c[m.party] || 0) + 1; });
    return c;
  }, [data]);
  return (
    <>
      <section className="sec"><div className="sh"><h2>Browse</h2></div>
        <div className="bgrid">
          {BROWSE.map(([k, cls, ic, label, sub]) => (
            <button key={k} className={'btile ' + cls} {...(['bills', 'lobbying', 'committees', 'ethics'].includes(k) ? { 'data-go': k } : ['Senate', 'House', 'Appointees', 'History'].includes(k) ? { 'data-f': k } : {})}><span className="bti"><Icon n={ic} /></span><b>{label}</b><span>{data ? sub(data) : '\u00a0'}</span></button>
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
    </>
  );
}

function SearchBar({ withMenu, q = '', setQ }: { withMenu: boolean; q?: string; setQ?: (v: string) => void }) {
  const { scope } = useContext(ScopeCtx);
  return (
    <div className="shead">
      <div className="sbar">
        <label className="sfield"><Icon n="search" /><input id="q" type="search" placeholder="Search people, bills, groups, committees" aria-label="Search" autoComplete="off" enterKeyHint="search" value={q} onChange={(e) => setQ?.(e.target.value)} />{q && <button className="sclear" aria-label="Clear search" onClick={() => setQ?.('')}>×</button>}</label>
        {withMenu && <button className="hamb" aria-label="Open menu" data-menu><Icon n="hamb" /></button>}
      </div>
      <div className="scopes">{SCOPES.map(([k, l, ic]) => <button key={k} data-f={k} aria-pressed={k === scope}>{ic && <Icon n={ic} />}{l}</button>)}</div>
    </div>
  );
}

function Home({ data, q, setQ }: { data: Data | null; q: string; setQ: (v: string) => void }) {
  const racesRows = useLoaded<{ data: Race }>('races?select=data&order=id');
  const races = useMemo(() => (racesRows ? racesRows.map((r) => r.data) : null), [racesRows]);
  const feed = useLoaded<Trade>('trade_feed?select=first_seen,comm&or=(comm.not.is.null,hi.gte.250001)&order=first_seen.desc,tdate.desc');
  const byId = useMemo(() => Object.fromEntries((data?.members || []).map((m) => [m.id, m])), [data]);
  return (
    <div className="wrap home">
      <div className="homehero bg-capfull">
        <header className="brandbar hashamb">
          <button className="hamb" aria-label="Open menu" data-menu><Icon n="hamb" /></button>
          <div className="logo"><Icon n="logo" /><i className="logo-div" aria-hidden="true" />Capitol Receipts</div>
          {data?.asOf && <span className="asof">Updated {fmtISO(data.asOf)}</span>}
        </header>
        <h1 className="hello">Who&apos;s in Congress, who pays them, and how they vote.</h1>
        <button className="langbtn notr">Español</button>
      </div>
      <SearchBar withMenu={false} q={q} setQ={setQ} />
      <ZipPicker wrapClass="sec smzip" />
      <RadarTeaser feed={feed} />
      <ElectionsBlock races={races} byId={byId} />
      <BrowseParty data={data} />
    </div>
  );
}

function Search({ data, q, setQ }: { data: Data | null; q: string; setQ: (v: string) => void }) {
  return (
    <div className="wrap">
      <SearchBar withMenu q={q} setQ={setQ} />
      <div className="lbanner bg-old" style={{ marginTop: '14px' }}><h1 tabIndex={-1}>236 years of public records</h1><span>Every member since 1789, every bill since 1947, and who pays to lobby them.</span></div>{' '}
      <ZipPicker wrapClass="sec" />
      <BrowseParty data={data} />
    </div>
  );
}

export default function NextApp() { return <AuthProvider><NextAppInner /><AuthSheet /></AuthProvider>; }

function NextAppInner() {
  const data = useData();
  const [tab, setTab] = useState('home');
  const [stack, setStack] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [scope, setScopeS] = useState('All');
  const auth = useAuth();
  const [wide, setWide] = useState(false);
  useEffect(() => { const mq = matchMedia('(min-width:1024px)'); const f = () => setWide(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, []);
  const [lang, setLangS] = useState('en');
  useEffect(() => { setLangS(store.get('lang', 'en') as string); }, []);
  useEffect(() => { if (lang !== 'es') return; let stop = () => {}; let dead = false; loadEs().then(() => { if (!dead) stop = watchSpanish(); }); return () => { dead = true; stop(); }; }, [lang]);
  const [menu, setMenu] = useState(false), [navKey, setNavKey] = useState(0);
  const setScope = (s: string) => { setScopeS(s); setQ(''); };
  const racesRows = useLoaded<{ data: Race }>('races?select=data&order=id');
  const races = useMemo(() => (racesRows ? racesRows.map((r) => r.data) : null), [racesRows]);
  const en = useMemo(() => (data ? enrich(data.members as Mem[]) : null), [data]);
  const open = (id: string) => { setStack((s) => [...s, id]); window.scrollTo(0, 0); };
  // ?m=<bioguide id> opens a member directly (handy for checking one screen at a time)
  useEffect(() => { const q = new URLSearchParams(location.search).get('m'); if (q) setStack([q]); }, []);
  const navGo = (g: string) => {
    setMenu(false);
    const i = g.indexOf(':'); const k = i < 0 ? g : g.slice(0, i), v = i < 0 ? '' : g.slice(i + 1);
    for (const x of Object.keys(NAVINIT)) delete (NAVINIT as Record<string, string | undefined>)[x];
    const toSearch = (sc: string) => { setStack([]); setTab('search'); setQ(''); setScopeS(sc); setNavKey((n) => n + 1); window.scrollTo(0, 0); };
    if (k === 'following' || k === 'more') { setStack([]); setTab(k); setScopeS('All'); setQ(''); window.scrollTo(0, 0); }
    else if (k === 'home') { setStack([]); setTab('home'); setScopeS('All'); setQ(''); window.scrollTo(0, 0); }
    else if (k === 'search') { setStack([]); setTab('search'); setScopeS('All'); setQ(''); window.scrollTo(0, 0); setTimeout(() => document.getElementById('q')?.focus(), 50); }
    else if (k === 'f') toSearch(v);
    else if (k === 'rank') { NAVINIT.msort = v; toSearch('Congress'); }
    else if (k === 'ncat') { NAVINIT.ncat = v; toSearch('Appointees'); }
    else if (k === 'hist') { NAVINIT.hk = v === 'archive' ? 'members' : v; toSearch('History'); }
    else if (k === 'party') { setTab('search'); setScopeS('All'); setQ(''); setStack(['party:' + v]); window.scrollTo(0, 0); }
    else if (['pro', 'radar', 'perf', 'mystocks'].includes(k)) { setTab('search'); setScopeS('All'); setQ(''); setStack([k + ':page']); window.scrollTo(0, 0); }
    else if (k === 'signin') auth.askSignIn('in');
    else if (k === 'stocks') { setStack([]); setTab('stockstab'); setQ(''); window.scrollTo(0, 0); }
    else if (['elections', 'committees', 'lobbying', 'industries', 'judges', 'caucuses', 'ethics', 'ogroups', 'pacs', 'companies'].includes(k)) { setTab('search'); setScopeS('All'); setQ(''); setStack([k + ':list']); window.scrollTo(0, 0); }
    else if (k === 'leaders') { setTab('search'); setScopeS('All'); setQ(''); setStack(['leaders:' + (v || 'wh')]); window.scrollTo(0, 0); }
    else if (k === 'how' || k === 'sources' || k === 'corrections' || k === 'browse') { setTab('search'); setScopeS('All'); setQ(''); setStack([k + ':page']); window.scrollTo(0, 0); }
    else if (k === 'xtr') { setTab('search'); setScopeS('All'); setQ(''); setStack(['xtr:list']); window.scrollTo(0, 0); }
    else if (k === 'compare') { setTab('search'); setScopeS('All'); setQ(''); setStack(['compare:list']); window.scrollTo(0, 0); }
    else if (k === 'bills') { NAVINIT.bmode = v === 'search' ? 'laws' : v; setTab('search'); setScopeS('All'); setQ(''); setNavKey((n) => n + 1); setStack(['bills:list']); window.scrollTo(0, 0); }
  };
  const top = stack[stack.length - 1];
  const m0 = en && top && !top.includes(':') ? en.list.find((m) => m.id === top) : null;
  return (
    <ScopeCtx.Provider value={{ scope, setScope }}><div onClick={(e) => {
      const el = e.target as HTMLElement;
      const lg = el.closest('[data-lang]') as HTMLElement | null; if (lg) { store.set('lang', lg.dataset.lang); location.reload(); return; }
      if (el.closest('[aria-label="Share"]')) { const u = location.origin + location.pathname + (top ? '?m=' + encodeURIComponent(top) : ''); const nav = navigator as Navigator & { share?: (d: { url: string; title: string }) => Promise<void> }; if (nav.share) nav.share({ url: u, title: document.title }).catch(() => {}); else navigator.clipboard?.writeText(u).catch(() => {}); return; }
      if (el.closest('[data-menu]')) { setMenu(true); return; }
      const sf = el.closest('[data-f]') as HTMLElement | null;
      if (sf && ['All', 'Congress', 'Senate', 'House', 'Appointees', 'History'].includes(sf.dataset.f!)) { setStack([]); if (tab !== 'search') setTab('search'); setScope(sf.dataset.f!); window.scrollTo(0, 0); return; }
      const t = el.closest('[data-p],[data-bk],[data-lob],[data-firm],[data-com],[data-eth],[data-hp],[data-ha],[data-n],[data-co],[data-pac],[data-billkey],[data-state],[data-dist],[data-party-page],[data-race],[data-og],[data-stock],[data-ind],[data-caucus],[data-judge],[data-vote],[data-mvotes],[data-xtr],[data-xpro]') as HTMLElement | null;
      if (!t) { const g = el.closest('[data-go]') as HTMLElement | null; if (g && (g.dataset.go === 'elections' || g.dataset.go === 'ogroups' || g.dataset.go === 'industries' || g.dataset.go === 'caucuses' || g.dataset.go === 'judges' || g.dataset.go === 'lobbying' || g.dataset.go === 'ethics' || g.dataset.go === 'bills' || g.dataset.go === 'committees' || g.dataset.go === 'xtr')) open(g.dataset.go + ':list'); return; }
      for (const k of ['p', 'bk', 'lob', 'firm', 'com', 'eth', 'hp', 'ha', 'n', 'co', 'pac', 'billkey', 'state', 'dist', 'partyPage', 'race', 'og', 'stock', 'ind', 'caucus', 'judge', 'vote', 'mvotes', 'xtr', 'xpro']) if (t.dataset[k]) { open(k === 'xpro' ? t.dataset[k]! + ':page' : k === 'p' ? t.dataset[k]! : `${k === 'bk' || k === 'billkey' ? 'bill' : k === 'partyPage' ? 'party' : k}:${t.dataset[k]}`); return; }
    }}>
      {top && top.includes(':') && en ? (
        <DetailRoute key={top + navKey} onGo={navGo} top={top} races={races} list={en.list} onBack={() => setStack((s) => s.slice(0, -1))} />
      ) : m0 && en ? (
        <Member key={m0.id} m0={m0} list={en.list} POOL={en.POOL} asOf={data?.asOfAll || null} races={races} onBack={() => setStack((s) => s.slice(0, -1))} />
      ) : (
        <div id="app" role="main" tabIndex={-1}>
          {scope !== 'All' && (tab === 'search' || tab === 'home') && en ? <div className="wrap"><SearchBar withMenu q={q} setQ={setQ} /><Explore key={navKey} scope={scope} list={en.list} q={q} /></div> : (tab === 'following' || tab === 'more') && !q.trim() ? (en ? (tab === 'more' ? <AccountPage /> : <MyRepsPage list={en.list} />) : null) : tab === 'stockstab' && !q.trim() ? (en ? <Stocks list={en.list} onBack={() => setTab('home')} /> : null) : tab === 'rankhub' && !q.trim() ? (en ? <Rankings list={en.list} onBack={() => setTab('home')} /> : null) : q.trim() ? (
            <div className="wrap"><SearchBar withMenu={tab === 'search'} q={q} setQ={setQ} />{en && <Results q={q} list={en.list} />}</div>
          ) : tab === 'search' ? <Search data={data} q={q} setQ={setQ} /> : <Home data={data} q={q} setQ={setQ} />}
        </div>
      )}
      <Drawer open={menu} onClose={() => setMenu(false)} onGo={navGo} signedIn={!!auth.user} lang={lang} />
      {wide && <RailMenu onGo={navGo} signedIn={!!auth.user} lang={lang} />}
      <nav className="tabbar" aria-label="Main">
        <div className="in" id="tabbar">
          {TABS.map(([k, l]) => (
            <button key={k} aria-current={k === tab && !m0 ? 'page' : 'false'} onClick={() => { if (k === 'menu') { setMenu(true); return; } if (k === 'home' || k === 'search' || k === 'rankhub' || k === 'stockstab') { setStack([]); setTab(k); if (k === 'home' || k === 'search') setScopeS('All'); window.scrollTo(0, 0); } }}><Icon n={'tab_' + k} />{l}</button>
          ))}
        </div>
      </nav>
      <div id="sheet" className="sheet" hidden><div className="panel" id="panel" role="dialog" aria-modal="true" /></div>
    </div></ScopeCtx.Provider>
  );
}
