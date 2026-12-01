'use client';
import { useEffect, useState } from 'react';

const I: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  pin: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  cap: '<path d="M12 3l9 4H3z"/><path d="M5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  badge: '<circle cx="12" cy="8" r="4"/><path d="M5 21c1-4 4-6 7-6s6 2 7 6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v6M12 7.5v.5"/>',
};
const Ic = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: I[n] }} />;

type Item = [string, string, string?];
const GROUPS: [string, string, string, Item[]][] = [
  ['congress', 'cap', 'Congress', [['f:Congress', 'Everyone in Congress'], ['f:Senate', 'Senators'], ['f:House', 'House members'], ['compare', 'Compare the parties'], ['committees', 'Committees'], ['elections', '2026 elections']]],
  ['stocks', 'chart', 'Stock trades', [['rank:trades', 'Who trades the most'], ['stocks', 'Stocks Congress trades'], ['rank:comm', 'Trades tied to their committees'], ['perf', 'Stock picks vs the market'], ['radar', 'Conflict radar'], ['xtr', 'The President and cabinet']]],
  ['money', 'doc', 'Money & lobbying', [['rank:raised', 'Biggest fundraisers'], ['pacs', 'PACs'], ['lobbying', 'Who spends most on lobbying'], ['companies', 'Companies'], ['rank:rev', 'Former staff now lobbying'], ['industries', 'Industries']]],
  ['bills', 'flag', 'Bills & votes', [['bills:lobbied', 'Most-lobbied bills'], ['bills:new', 'New laws this Congress'], ['bills:search', 'Find a bill'], ['rank:missed', 'Most votes missed'], ['rank:breaks', 'Breaks with their party most']]],
  ['leaders', 'badge', 'Leaders & appointees', [['leaders:wh', 'President & Vice President'], ['leaders:cabinet', 'The Cabinet'], ['leaders:court', 'Supreme Court'], ['ncat:All', 'Everyone confirmed since 2025'], ['judges', 'Federal judges']]],
];

export function Drawer({ open, onClose, onGo, signedIn, lang }: { open: boolean; onClose: () => void; onGo: (g: string) => void; signedIn: boolean; lang: string }) {
  return <DrawerBody open={open} onClose={onClose} onGo={onGo} signedIn={signedIn} lang={lang} />;
}

export function RailMenu({ onGo, signedIn, lang }: { onGo: (g: string) => void; signedIn: boolean; lang: string }) {
  const [grp, setGrp] = useState('congress');
  return <aside className="railmenu" aria-label="Site menu"><MenuBody grp={grp} setGrp={setGrp} onGo={onGo} onClose={() => {}} signedIn={signedIn} lang={lang} rail /></aside>;
}

function DrawerBody({ open, onClose, onGo, signedIn, lang }: { open: boolean; onClose: () => void; onGo: (g: string) => void; signedIn: boolean; lang: string }) {
  const [grp, setGrp] = useState('congress');
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) { document.body.style.overflow = 'hidden'; const r = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(r); }
    document.body.style.overflow = ''; setShown(false);
  }, [open]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; if (open) addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={'drawer' + (shown ? ' in' : '')} id="drawer">
      <div className="dscrim" onClick={onClose} />
      <aside className="dpanel" role="dialog" aria-modal="true" aria-label="Menu">
        <MenuBody grp={grp} setGrp={setGrp} onGo={onGo} onClose={onClose} signedIn={signedIn} lang={lang} />
      </aside>
    </div>
  );
}

function MenuBody({ grp, setGrp, onGo, onClose, signedIn, lang, rail }: { grp: string; setGrp: (g: string) => void; onGo: (g: string) => void; onClose: () => void; signedIn: boolean; lang: string; rail?: boolean }) {
  return <>
    <div className="dtop">
      <div className="logo" {...(rail ? { 'data-go': 'home', role: 'button', tabIndex: 0, onClick: () => onGo('home') } : {})}>Capitol Receipts</div>
      {!rail && <button className="dclose" aria-label="Close menu" onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg></button>}
    </div>
    <button className="dsearch" onClick={() => onGo('search')}><Ic n="search" /><span>Search people, bills, votes</span></button>
    <div className="dsec">{signedIn ? <button className="ditem big" onClick={() => onGo('following')}><Ic n="star" /><span>My reps &amp; following</span></button> : <button className="ditem big" onClick={() => onGo('signin')}><Ic n="badge" /><span>Sign in</span><em>Free</em></button>}</div>
    {GROUPS.map(([id, ic, label, items]) => {
      const o = grp === id;
      return (
        <div key={id} className={'dgroup' + (o ? ' open' : '')}>
          <button className="dhead" aria-expanded={o} onClick={() => setGrp(o ? '' : id)}><Ic n={ic} /><span>{label}</span><svg className="dchev" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 4.5 6 7.5 9 4.5" /></svg></button>
          <div className="ditems">{items.map(([go, l, sub]) => <button key={go} className="ditem" onClick={() => onGo(go)}><span>{l}</span>{sub ? <em>{sub}</em> : null}</button>)}</div>
        </div>
      );
    })}
    <div className="dsec"><button className="ditem big" onClick={() => onGo('browse')}><Ic n="pin" /><span>Browse everything</span></button></div>
    <div className="dsmall"><button onClick={() => onGo('how')}>How we measure</button><button onClick={() => onGo('sources')}>Sources</button><button onClick={() => onGo('corrections')}>Corrections</button><button onClick={() => onGo('pro')}>Pro</button>{signedIn && <button onClick={() => onGo('more')}>Account</button>}</div>
    <div className="langseg" role="group" aria-label="Language"><button data-lang="en" aria-pressed={lang !== 'es'}>English</button><button data-lang="es" aria-pressed={lang === 'es'}>Español</button></div>
    <div className="dfoot">Nonpartisan. Built on public records. Not affiliated with any government agency.</div>
  </>;
}
