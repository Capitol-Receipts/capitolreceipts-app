'use client';
import { useEffect, useState } from 'react';

const I: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>',
  home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>',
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
  ['congress', 'cap', 'Congress today', [['f:Congress', 'Everyone in Congress', '539'], ['f:Senate', 'Senators'], ['f:House', 'House members'], ['party:D', 'Democrats'], ['party:R', 'Republicans'], ['party:I', 'Independents'], ['compare', 'Compare the parties']]],
  ['rank', 'chart', 'Rankings', [['rank:trades', 'Most stock trades'], ['rank:comm', 'Trades tied to their committees'], ['rank:missed', 'Most votes missed'], ['rank:breaks', 'Breaks with party most'], ['rank:raised', 'Biggest fundraisers'], ['rank:small', 'Most small-donor money'], ['rank:pac', 'Most PAC money'], ['rank:rev', 'Most ex-staff lobbying']]],
  ['bills', 'doc', 'Bills & laws', [['bills:lobbied', 'Most-lobbied bills'], ['bills:new', 'New laws this Congress'], ['bills:laws', 'Every law since 1947'], ['bills:veto', 'Vetoed bills'], ['bills:search', 'Find a bill']]],
  ['apps', 'badge', 'Appointees', [['ncat:All', 'Everyone confirmed since 2025'], ['xtr', 'Their stock trades'], ['ncat:Cabinet', 'Cabinet'], ['ncat:Agency leaders', 'Agency leaders'], ['ncat:Judges', 'Judges'], ['ncat:Ambassadors', 'Ambassadors'], ['ncat:Prosecutors & marshals', 'Prosecutors & marshals']]],
  ['hist', 'clock', 'History', [['hist:members', 'Past members of Congress'], ['hist:apps', 'Past appointees'], ['hist:exec', 'Presidents & vice presidents'], ['hist:archive', 'From the archives']]],
  ['pro', 'star', 'Pro', [['pro', 'Capitol Receipts Pro'], ['radar', 'Conflict radar'], ['perf', 'Stock picks vs the S&P 500'], ['mystocks', 'Your stocks in Congress']]],
  ['about', 'info', 'About', [['how', 'How we measure'], ['sources', 'Where the data comes from'], ['more', 'Account & settings']]],
];

export function Drawer({ open, onClose, onGo }: { open: boolean; onClose: () => void; onGo: (g: string) => void }) {
  const [grp, setGrp] = useState('congress');
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) { document.body.style.overflow = 'hidden'; const r = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(r); }
    document.body.style.overflow = ''; setShown(false);
  }, [open]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; if (open) addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={'drawer' + (shown ? ' in' : '')} id="drawer" onClick={(e) => e.stopPropagation()}>
      <div className="dscrim" onClick={onClose} />
      <aside className="dpanel" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="dtop">
          <div className="logo">Capitol Receipts</div>
          <button className="dclose" aria-label="Close menu" onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
        <button className="dsearch" onClick={() => onGo('search')}><Ic n="search" /><span>Search people, bills, votes</span></button>
        <div className="dsec">
          <button className="ditem big" onClick={() => onGo('home')}><Ic n="home" /><span>Home</span></button>
          <button className="ditem big" onClick={() => onGo('following')}><Ic n="star" /><span>My reps &amp; following</span></button>
        </div>
        {GROUPS.map(([id, ic, label, items]) => {
          const o = grp === id;
          return (
            <div key={id} className={'dgroup' + (o ? ' open' : '')}>
              <button className="dhead" aria-expanded={o} onClick={() => setGrp(o ? '' : id)}><Ic n={ic} /><span>{label}</span><svg className="dchev" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 4.5 6 7.5 9 4.5" /></svg></button>
              <div className="ditems">{items.map(([go, l, sub]) => <button key={go} className="ditem" onClick={() => onGo(go)}><span>{l}</span>{sub ? <em>{sub}</em> : null}</button>)}</div>
            </div>
          );
        })}
        <div className="dfoot">Nonpartisan. Built on public records. Not affiliated with any government agency.</div>
      </aside>
    </div>
  );
}
