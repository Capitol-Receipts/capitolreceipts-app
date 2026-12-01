// Party page (port of party.js partyPage) and the party-control chart.
import { useEffect, useMemo, useState } from 'react';
import { M, ord } from '../../lib/next-app/elections';
import { dbGet } from '../../lib/next-app/db';
import { loadHist } from '../../lib/next-app/hist';
import { Mem, median, pct, SPEAKER } from '../../lib/next-app/member';
import { Env, Loading } from './Detail';
import { Glance, Topic } from './Member';
import { PNav } from './Rankings';

const PARTYNAME: Record<string, string> = { D: 'Democrats', R: 'Republicans', I: 'Independents' };
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
let partiesP: Promise<any> | null = null;
const loadParties = () => partiesP || (partiesP = dbGet<{ value: any }[]>('app_meta?select=value&key=eq.parties').then((r) => r[0]?.value || {}));

function stats(list: Mem[], p: string, agg: any) {
  const ms = list.filter((m) => m.party === p), v = ms.filter((m) => !m.delegate);
  const att = v.filter((m) => m.elig >= 50 && m.id !== SPEAKER), money = ms.filter((m) => m.money), big = money.filter((m) => m.money.rec >= 50000);
  const mix = { small: 0, big: 0, pac: 0, party: 0, self: 0, other: 0 };
  money.forEach((m) => { const f = m.money, s = f.small || 0, b = Math.max(0, f.indiv - s); mix.small += s; mix.big += b; mix.pac += f.pac; mix.party += f.party; mix.self += f.self; mix.other += Math.max(0, f.rec - s - b - f.pac - f.party - f.self); });
  return {
    p, ms, v, n: ms.length, sen: ms.filter((m) => m.chamber === 'Senate').length, house: ms.filter((m) => m.chamber === 'House' && !m.delegate).length, del: ms.filter((m) => m.delegate).length,
    age: avg(ms.filter((m) => m.age).map((m) => m.age)), years: avg(ms.map((m) => m.years)),
    missed: avg(att.map((m) => m.missed)), missedMed: att.length ? median(att.map((m) => m.missed)) : null,
    unity: avg(v.filter((m) => m.unity != null && m.unityN >= 50).map((m) => m.unity)),
    raisedTot: sum(money.map((m) => m.money.rec)), raised: avg(money.map((m) => m.money.rec)), raisedMed: money.length ? median(money.map((m) => m.money.rec)) : null,
    small: avg(big.filter((m) => m.smallShare != null).map((m) => m.smallShare)), pac: avg(big.map((m) => m.pacShare)), mix,
    traders: v.filter((m) => m.tradeN > 0).length, trades: sum(v.map((m) => m.tradeN || 0)), tradesAvg: avg(v.map((m) => m.tradeN || 0)) || 0, tradesMed: v.length ? median(v.map((m) => m.tradeN || 0)) : 0,
    comm: sum(v.map((m) => m.commTrades || 0)), rev: sum(v.map((m) => m.revN || 0)), eth: ms.filter((m) => m.ethN).length, agg: agg?.[p] || {},
  };
}

function ControlChart({ p, rows }: { p: string; rows: number[][] }) {
  const W = 320, h = 150, n = rows.length, bw = W / n;
  const bar = (k: number, y0: number, hh: number) => rows.map((r, i) => { const t = r[k] + r[k + 1] + r[k + 2] || 1; const d = r[k] / t, rr = r[k + 1] / t; return <g key={i}><rect x={(i * bw).toFixed(2)} y={y0} width={(bw + 0.3).toFixed(2)} height={(hh * d).toFixed(1)} style={{ fill: 'var(--D)' }} /><rect x={(i * bw).toFixed(2)} y={(y0 + hh * (1 - rr)).toFixed(1)} width={(bw + 0.3).toFixed(2)} height={(hh * rr).toFixed(1)} style={{ fill: 'var(--R)' }} /></g>; });
  const iH = p === 'D' ? 1 : 2, oH = p === 'D' ? 2 : 1;
  const mine = rows.filter((r) => r[iH] > r[oH]).length;
  return <div className="sec"><div className="sh"><h2>Who has controlled Congress</h2></div><div className="group pad">
    <svg className="chart" viewBox={`0 0 ${W} ${h}`} role="img" aria-label="Share of seats by party since 1857"><text className="tl" x="0" y="10">House</text>{bar(1, 14, 52)}<text className="tl" x="0" y="82">Senate</text>{bar(4, 86, 46)}<line className="g" x1="0" x2={W} y1="40" y2="40" style={{ strokeDasharray: '2 3' }} /><line className="g" x1="0" x2={W} y1="109" y2="109" style={{ strokeDasharray: '2 3' }} />
      {[0, Math.floor(n / 2), n - 1].map((i, j) => <text key={j} className="tl" x={(i * bw + bw / 2).toFixed(1)} y={h - 4} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{1787 + 2 * rows[i][0]}</text>)}</svg>
    <div className="mini-legend" style={{ marginTop: 8 }}><span><i style={{ background: 'var(--D)' }} />Democrats</span><span><i style={{ background: 'var(--R)' }} />Republicans</span><span><i style={{ background: 'var(--seg)' }} />Others</span></div></div>
    <div className="cap">Share of seats in every Congress since 1857 (the first with both modern parties). {PARTYNAME[p]} held a House majority in {mine} of {n} Congresses.</div></div>;
}

export function PartyPage({ p, env }: { p: string; env: Env }) {
  const [agg, setAgg] = useState<any>(null);
  const [control, setControl] = useState<number[][] | null>(null);
  useEffect(() => { let live = true; loadParties().then((x) => live && setAgg(x)).catch(() => live && setAgg({})); loadHist().then((h) => live && setControl(h.control)).catch(() => {}); return () => { live = false; }; }, []);
  const S = useMemo(() => (agg ? Object.fromEntries(['D', 'R', 'I'].map((k) => [k, stats(env.list, k, agg)])) : null), [agg, env.list]);
  if (!PARTYNAME[p]) return <><PNav title="" onBack={env.onBack} /><div className="wrap"><div className="empty" style={{ paddingTop: 'calc(var(--navh) + 24px)' }}>We couldn’t find that party.</div></div></>;
  if (!S) return <Loading what="party records" onBack={env.onBack} />;
  const s = S[p], main = (['D', 'R', 'I'].filter((x) => x !== p)).find((x) => x !== 'I')!, os = S[main];
  const mixParts: [string, number, string][] = ([['Small donors', s.mix.small, 'var(--c-money)'], ['Big donors', s.mix.big, 'color-mix(in srgb,var(--c-money) 55%,var(--surface))'], ['PACs', s.mix.pac, 'var(--ink)'], ['Party, self & other', s.mix.party + s.mix.self + s.mix.other, 'var(--fill3)']] as [string, number, string][]).filter((x) => x[1] > 0);
  const ind = (s.agg.industries || []).filter((r: any[]) => !/^(Other or not listed|Not employed|Retired|Other business|Politicians|Party committees)/.test(r[0])).slice(0, 3);
  const Cmp = ({ label, a, b, fmt }: { label: string; a: number | null; b: number | null; fmt: (x: number) => string }) => a == null || b == null ? null : <div className="cmprow"><span>{label}</span><b className={'pc-' + p}>{fmt(a)}</b><b className={'pc-' + main}>{fmt(b)}</b></div>;
  return <>
    <PNav title={PARTYNAME[p]} onBack={env.onBack} />
    <section className={`phero p-${p} bg-capfull`}><div className="in">
      <div className="pbadge">{p}</div><h1>{PARTYNAME[p]} in Congress</h1>
      <div className="psub">{s.sen} senator{s.sen === 1 ? '' : 's'} · {s.house} House member{s.house === 1 ? '' : 's'}{s.del ? ` · ${s.del} delegate${s.del > 1 ? 's' : ''}` : ''}</div>
      <div className="pchips"><span>Average age {Math.round(s.age || 0)}</span><span>Average {Math.round(s.years || 0)} years in Congress</span></div>
      <button className="follow" data-plist={p}>See all {s.n} members</button>
    </div></section>
    <div className="wrap">
      <div className="glance"><Glance label="Avg votes missed" val={pct(s.missed, 1)} sub={`Typical ${pct(s.missedMed, 1)}`} hot={false} /><Glance label="Avg raised" val={M(s.raised || 0)} sub={`Typical ${M(s.raisedMed || 0)}`} hot={false} /><Glance label="Avg stock trades" val={s.tradesAvg.toFixed(1)} sub={`Typical ${s.tradesMed}`} hot={false} /></div>
      {p === 'I' && <div className="calm" style={{ marginTop: 14 }}>With only a few independents, one person can swing these averages a lot.</div>}
      <section className="sec"><div className="sh"><h2>Side by side</h2><button data-compare>All parties</button></div><div className="group pad cmp">
        <div className="cmprow head"><span></span><b className={'pc-' + p}>{PARTYNAME[p]}</b><b className={'pc-' + main}>{PARTYNAME[main]}</b></div>
        <Cmp label="Votes missed" a={s.missed} b={os.missed} fmt={(x) => pct(x, 1)} /><Cmp label="Votes with own party" a={s.unity} b={os.unity} fmt={(x) => pct(x, 1)} /><Cmp label="Raised per member" a={s.raised} b={os.raised} fmt={M} /><Cmp label="From small donors" a={s.small} b={os.small} fmt={(x) => pct(x)} /><Cmp label="From PACs" a={s.pac} b={os.pac} fmt={(x) => pct(x)} /><Cmp label="Members who trade stocks" a={s.traders / s.v.length} b={os.traders / os.v.length} fmt={(x) => pct(x)} /><Cmp label="Stock trades per member" a={s.tradesAvg} b={os.tradesAvg} fmt={(x) => x.toFixed(1)} />
      </div><div className="cap">Averages across each party&apos;s members. Same formulas for both.</div></section>
      <section className="sec"><div className="topics">
        <Topic cat="money" title="Who funds them" topic="p-money" summary={<>Raised <b>{M(s.raisedTot)}</b> together for 2026.{ind.length ? <> Biggest industries: <b>{ind.map((r: any[]) => r[0].toLowerCase()).join(', ')}</b>.</> : null}</>}>
          <div className="stack">{mixParts.map((x, i) => <span key={i} style={{ width: `${(x[1] / s.raisedTot * 100).toFixed(1)}%`, background: x[2] }} />)}</div><div className="mini-legend">{mixParts.map((x, i) => <span key={i}><i style={{ background: x[2] }} />{x[0]} {pct(x[1] / s.raisedTot)}</span>)}</div></Topic>
        <Topic cat="stocks" title="Stock trades" topic="p-stocks" summary={<><b>{s.traders}</b> of {s.v.length} members reported trades, <b>{ord(s.trades)}</b> in all. <b className="hl">{ord(s.comm)}</b> were in industries their committees oversee.</>}>
          {(s.agg.ticks || []).length ? <div className="names">{s.agg.ticks.slice(0, 3).map((t: any[], i: number) => <span key={i}>{t[0]} <em>{t[1]} trades</em></span>)}</div> : null}</Topic>
        <Topic cat="votes" title="Voting" topic="p-votes" summary={<>Members showed up for <b>{pct(1 - (s.missed || 0), 1)}</b> of votes on average and sided with their party <b>{pct(s.unity, 0)}</b> of the time when the parties split.</>}>
          <div className="meter"><span className="mf" style={{ width: `${((s.unity || 0) * 100).toFixed(1)}%` }} /></div><div className="sparkl"><span>Party loyalty</span><span>{pct(s.unity, 1)}</span></div></Topic>
        <Topic cat="influence" title="Lobbying & ethics" topic="p-influence" summary={<><b>{ord(s.rev)}</b> former staffers of these members are now lobbyists. <b>{s.eth}</b> member{s.eth === 1 ? ' has' : 's have'} House Ethics Committee statements since 2025.</>} />
      </div></section>
      {control && (p === 'D' || p === 'R') && <ControlChart p={p} rows={control} />}
      <div className="note">Averages include every current member with data. &quot;Typical&quot; is the middle member, which is less affected by a few extreme cases.</div>
    </div></>;
}
