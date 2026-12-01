import { M } from '../../lib/next-app/elections';
import { Mem, pct } from '../../lib/next-app/member';
import { Face, svgIcon } from './Member';

const partyLine = (m: Mem) => `${m.partyName} · ${m.chamber === 'Senate' ? 'Senator' : m.delegate ? 'Delegate' : 'Rep.'} · ${m.chamber === 'Senate' ? m.stateName : m.state + (m.district ? '-' + m.district : '')}`;
type Spec = [(m: Mem) => number | null | undefined, (m: Mem) => string];
const SORTS: Record<string, Spec> = {
  trades: [(m) => m.tradeN, (m) => m.tradeN.toLocaleString()],
  comm: [(m) => m.commTrades, (m) => String(m.commTrades)],
  raised: [(m) => m.money?.rec, (m) => M(m.money?.rec)],
  small: [(m) => m.smallShare, (m) => pct(m.smallShare)],
  pac: [(m) => m.pacShare, (m) => pct(m.pacShare)],
  missed: [(m) => m.missed, (m) => pct(m.missed, 1)],
  breaks: [(m) => m.breaks, (m) => pct(m.breaks, 1)],
  rev: [(m) => m.revN, (m) => String(m.revN)],
};
const RANKS: [string, string][] = [['trades', 'Most stock trades'], ['comm', 'Trades tied to their committees'], ['raised', 'Biggest fundraisers'], ['small', 'Most small-donor money'], ['pac', 'Most PAC money'], ['missed', 'Most votes missed'], ['breaks', 'Breaks with their party most'], ['rev', 'Former staff now lobbying']];
const Chev = () => <svg className="chev" viewBox="0 0 8 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" /></svg>;

export function PNav({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="pnav scrolled" id="nav"><div className="in">
      <button onClick={onBack} aria-label="Back">{svgIcon(<path d="M15 4l-8 8 8 8" />, 2.4)}</button>
      <span className="mid" style={{ opacity: 1 }} tabIndex={-1}>{title}</span>
      <button aria-label="Share">{svgIcon(<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M6 11H5v10h14V11h-1" />, 2)}</button>
      <span className="pright"><button aria-label="Menu" data-menu>{svgIcon(<path d="M4 7h16M4 12h16M4 17h16" />, 2.3)}</button></span>
    </div></header>
  );
}

export default function Rankings({ list, onBack }: { list: Mem[]; onBack: () => void }) {
  return (
    <div id="app" role="main" tabIndex={-1}>
      <PNav title="Rankings" onBack={onBack} />
      <div className="wrap" style={{ paddingTop: 'calc(var(--navh) + 12px)' }}>
        <p className="s" style={{ margin: '4px 16px 8px' }}>The top three on each list. Tap “See all” for everyone, or filter by party or chamber there.</p>
        {RANKS.map(([k, l]) => {
          const [f, fmt] = SORTS[k];
          const top = list.filter((m) => { const v = f(m); return v != null && v !== 0; }).sort((a, b) => (f(b) as number) - (f(a) as number)).slice(0, 3);
          return (
            <section className="sec" key={k}>
              <div className="sh"><h2>{l}</h2><button>See all</button></div>
              <div className="group">{top.map((m, i) => (
                <button className="row plain" data-p={m.id} key={m.id} style={{ gridTemplateColumns: 'auto auto 1fr auto auto', gap: 10 }}>
                  <span className="rkn">{i + 1}</span><Face m={m} size={34} />
                  <span style={{ minWidth: 0 }}><span className="t">{m.name}</span><br /><span className="s">{partyLine(m)}</span></span>
                  <span className="val">{fmt(m)}</span><Chev />
                </button>))}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
