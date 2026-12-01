import { LeadersPage } from './Leaders';
import { ProPage, RadarPage, PerfPage, MyStocksPage } from './Pro';
import { ExecTradesPage, ExecTradesOne } from './Detail11';
import { Shell } from './Detail9';
import { PartyCompare } from './Results';
import { useMemo } from 'react';
import { Race } from '../../lib/next-app/elections';
import { Mem } from '../../lib/next-app/member';
import { CompanyPage, PacPage } from './Detail2';
import { ElectionsPage, OgPage, OgroupsPage, RacePage } from './Elections';
import { PartyPage } from './Detail5';
import { DistrictPage, StatePage } from './Detail4';
import { AppPage, NomPage, PastPage } from './Detail3';
import { IndustriesPage, IndustryPage, StockPage } from './Detail6';
import { CaucusPage, CaucusesPage, JudgePage, JudgesPage } from './Detail7';
import { MemberVotesPage, VotePage } from './Detail8';
import { CommitteesPage, EthicsListPage, LobbyingPage } from './Detail9';
import { BillsPage } from './Detail10';
import { BillPage, ClientPage, CommPage, EthicsPage, FirmPage, NotFound } from './Detail';

/** Picks the screen for a "kind:id" entry on the navigation stack. */
export default function DetailRoute({ top, list, onBack, races }: { top: string; list: Mem[]; onBack: () => void; races?: Race[] | null }) {
  const byId = useMemo(() => Object.fromEntries(list.map((m) => [m.id, m])), [list]);
  const i = top.indexOf(':'), kind = top.slice(0, i), id = top.slice(i + 1);
  const env = { list, byId, onBack, races };
  switch (kind) {
    case 'bill': return <BillPage k={id} env={env} />;
    case 'lob': return <ClientPage id={id} env={env} />;
    case 'firm': return <FirmPage id={id} env={env} />;
    case 'com': return <CommPage id={id} env={env} />;
    case 'co': return <CompanyPage id={id} env={env} />;
    case 'pac': return <PacPage id={id} env={env} />;
    case 'hp': return <PastPage id={id} env={env} />;
    case 'ha': return <AppPage id={id} env={env} />;
    case 'n': return <NomPage id={id} env={env} />;
    case 'state': return <StatePage st={id} env={env} />;
    case 'dist': return <DistrictPage k={id} env={env} />;
    case 'party': return <PartyPage p={id} env={env} />;
    case 'race': return <RacePage id={id} env={env} />;
    case 'og': return <OgPage id={id} env={env} />;
    case 'elections': return <ElectionsPage env={env} />;
    case 'ogroups': return <OgroupsPage env={env} />;
    case 'stock': return <StockPage tk={id} env={env} />;
    case 'ind': return <IndustryPage slug={id} env={env} />;
    case 'industries': return <IndustriesPage env={env} />;
    case 'caucus': return <CaucusPage id={id} env={env} />;
    case 'caucuses': return <CaucusesPage env={env} />;
    case 'judge': return <JudgePage id={id} env={env} />;
    case 'judges': return <JudgesPage env={env} />;
    case 'vote': return <VotePage k={id} env={env} />;
    case 'mvotes': return <MemberVotesPage id={id} env={env} />;
    case 'lobbying': return <LobbyingPage env={env} />;
    case 'committees': return <CommitteesPage env={env} />;
    case 'ethics': return <EthicsListPage env={env} />;
    case 'bills': return <BillsPage env={env} />;
    case 'compare': return <Shell title="Compare the parties" bg="bg-capfull" env={env} sub="Democrats and Republicans side by side, across everyone in Congress."><PartyCompare ms={list.filter((m) => m.chamber === 'Senate' || m.chamber === 'House')} title="Congress" /></Shell>;
    case 'xtr': return id === 'list' ? <ExecTradesPage env={env} /> : <ExecTradesOne slug={id} env={env} />;
    case 'pro': return <ProPage env={env} />;
    case 'radar': return <RadarPage env={env} />;
    case 'perf': return <PerfPage env={env} />;
    case 'mystocks': return <MyStocksPage env={env} />;
    case 'leaders': return <LeadersPage mode={id} env={env} />;
    case 'eth': return <EthicsPage id={id} env={env} />;
    default: return <NotFound onBack={onBack} />;
  }
}
