// How we measure, Where the data comes from, Coming next (ports of core.js sheets, as full pages).
import { useEffect, useState } from 'react';
import { dbGet } from '../../lib/next-app/db';
import { fmtISO, fmtUS } from '../../lib/next-app/format';
import { Env } from './Detail';
import { Shell } from './Detail9';
import { Chev } from './MemberTabs';

const Items = ({ rows }: { rows: [string, string, string?][] }) => <div className="group">{rows.map(([a, b, c]) => <div key={a} className="item"><h3>{a}</h3><p>{b}</p>{c ? <p style={{ color: 'var(--soft)', fontSize: 13 }}>{c}</p> : null}</div>)}</div>;

export function HowPage({ env }: { env: Env }) {
  return <Shell title="How we measure" bg="bg-white" env={env} sub="Every official is measured with the same formulas, using public records only."><Items rows={[
    ['Same rules for everyone', 'Every senator is compared with other senators, and every House member with other House members. Party is never part of the math.'],
    ['No overall grade', 'We show each measure on its own so you can decide what matters to you.'],
    ['The middle line', 'The line in the middle of each bar is the typical member. The dot shows where this person falls.'],
    ['Shows up to vote', 'Roll-call votes they cast, divided by the votes held while they were in office.'],
    ['Votes with their party', 'Only counts votes where most Democrats and most Republicans voted opposite ways. Independents are compared with the party they caucus with.'],
    ['Small donors', 'Total money from individuals minus gifts over $200 (which must be itemized). Campaigns that raised under $50,000 aren’t ranked.'],
    ['Stock trades', 'Individual trades listed in required reports since January 2025, for the member, their spouse and dependents. Paper filings aren’t counted yet. Trading is legal.'],
    ['Trades tied to committees', 'Each traded company gets its industry from its SEC filings. A trade is flagged when that industry falls under a committee the member sits on (for example, energy companies and the Energy Committee).'],
    ['Money by industry', 'Each donor is grouped by the employer and job they report, and each PAC by its sponsor, using one fixed set of keyword rules. Some gifts can’t be grouped and are shown as such.'],
    ['Former staff lobbying', 'Lobbyists must list past government jobs. We count people whose listed job names this member. It’s legal and common, and shows who has access.'],
  ]} /></Shell>;
}

const PHOTOS: [string, string][] = [['U.S. Capitol, west front', 'United_States_Capitol_-_west_front.jpg'], ['U.S. Capitol, full view', 'Capitol_Building_Full_View.jpg'], ['U.S. Capitol at dusk', 'Capitol_at_Dusk_2.jpg'], ['U.S. Capitol at night', 'US_Capitol_Building_at_night_Jan_2006.jpg'], ['House chamber', 'United_States_House_of_Representatives_chamber.jpg'], ['Supreme Court', 'US_Supreme_Court.JPG'], ['Supreme Court at dusk', 'Panorama_of_United_States_Supreme_Court_Building_at_Dusk.jpg'], ['White House', 'WhiteHouseSouthFacade.JPG'], ['Library of Congress', 'Library_of_Congress_Great_Hall_-_Jan_2006.jpg']];
export function SourcesPage({ env }: { env: Env }) {
  const [a, setA] = useState<Record<string, string>>({});
  useEffect(() => { dbGet<{ key: string; value: any }[]>('app_meta?select=key,value&key=eq.asOf').then((r) => setA(r[0]?.value || {})).catch(() => {}); }, []);
  const chk = a.roster ? `Checked ${fmtISO(a.roster)}` : '';
  return <Shell title="Our data" bg="bg-capfull" env={env} sub="Everything here is public record."><Items rows={[
    ['Members, parties, committees', 'congress-legislators project', chk],
    ['Roll-call votes and confirmations', 'Voteview (UCLA)', a.votes ? `Through ${fmtISO(a.votes)}` : ''],
    ['Campaign money', 'FEC candidate summaries, itemized individual gifts, PAC contributions', a.fec ? '2025–26 cycle, latest reports through ' + fmtUS(a.fec) : '2025–26 cycle'],
    ['House stock trades', 'House Clerk periodic transaction reports (PDF)', a.ptr ? `Checked ${fmtISO(a.ptr)}` : ''],
    ['Senate stock trades', 'Senate electronic financial disclosures', a.ptr ? `Checked ${fmtISO(a.ptr)}` : ''],
    ['Lobbying', 'Lobbying Disclosure Act reports (lda.gov)'],
    ['Company industries', 'SEC company filings (industry codes)', chk],
    ['Ethics', 'House Ethics Committee public statements', 'Since January 2025'],
    ['Appointee finances', 'Office of Government Ethics disclosures and ethics agreements', chk],
  ]} />
    <div className="sec"><div className="sh"><h2 style={{ fontSize: 15, color: 'var(--soft)' }}>Header photos</h2></div><div className="group">{PHOTOS.map(([t, f]) => <a key={f} className="row plain" style={{ gridTemplateColumns: '1fr auto' }} href={`https://commons.wikimedia.org/wiki/File:${f}`} target="_blank" rel="noopener"><span>{t}<br /><span className="s">Wikimedia Commons · photographer and license</span></span><Chev /></a>)}</div></div>
    <div className="note">Everything here is public record. We leave out a small number of filings with clearly implausible amounts. Each profile links to the original filings.</div>
  </Shell>;
}
