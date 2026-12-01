// Member-page numbers, ported from public/app/js (core.js, ui.js, friendly.js). Same formulas, same wording.
import { ST, fmtISO } from './format';
import { M, ord } from './elections';
import { dbGet } from './db';

export type Mem = Record<string, any>;
export const SPEAKER = 'J000299';
export const PN: Record<string, string> = { R: 'Republican', D: 'Democrat', I: 'Independent' };
export const PADJ: Record<string, string> = { D: 'Democratic', R: 'Republican', I: 'independent' };
export const PARTYNAME: Record<string, string> = { D: 'Democrats', R: 'Republicans', I: 'Independents' };

export const pct = (x: number | null | undefined, d = 0) => (x == null || isNaN(x) ? '—' : (x * 100).toFixed(d) + '%');
export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
export const share = (arr: number[], v: number) => (arr.length ? arr.filter((x) => x < v).length / arr.length : 0);
export const nth = (n: number) => n + (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
export const billName = (b: string) => { const k = billKey(b), x = k.match(/^([A-Z]+)(\d+)$/); if (!x) return b; return (({ HR: 'H.R.', S: 'S.', HJRES: 'H.J.Res.', SJRES: 'S.J.Res.', HCONRES: 'H.Con.Res.', SCONRES: 'S.Con.Res.', HRES: 'H.Res.', SRES: 'S.Res.' } as Record<string, string>)[x[1]] || x[1]) + ' ' + x[2]; };
export const billKey = (b?: string) => (b || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const NOISE = /^(Other or not listed|Not employed|Retired|Other business|Politicians|Party committees)/;
export const topIndustry = (m: Mem): [string, number] | undefined => (m.industries || []).filter((r: any[]) => !NOISE.test(r[0]))[0];

export type Pool = Record<'present' | 'unity' | 'small' | 'pacShare' | 'trades' | 'rev' | 'comm', number[]>;

/** Adds the derived fields the old app computes once for every member (core.js). */
export function derive(r: Mem): Mem {
  const m = { ...r };
  m.title = m.chamber === 'Senate' ? 'Sen.' : m.delegate ? 'Del.' : 'Rep.';
  m.full = `${m.title} ${m.name}`;
  m.stateName = ST[m.state] || m.state;
  m.where = m.chamber === 'Senate' ? m.stateName : m.district ? `${m.stateName} · District ${m.district}` : `${m.stateName} · At large`;
  m.pacShare = m.money && m.money.rec > 0 ? m.money.pac / m.money.rec : null;
  m.missed = m.elig && m.id !== SPEAKER ? 1 - m.present : null;
  m.breaks = m.unity != null && m.unityN >= 50 ? 1 - m.unity : null;
  m.revN = m.revolving ? m.revolving.length : m.revN || 0;
  m.tradeN = m.tradeN || 0; m.commTrades = m.commTrades || 0; m.ethN = (m.ethics || []).length;
  m.years = 2026 - m.since;
  return m;
}
export function enrich(raw: Mem[]) {
  const list = raw.map(derive);
  const POOL = {} as Record<string, Pool>;
  (['Senate', 'House'] as const).forEach((ch) => {
    const g = list.filter((m) => m.chamber === ch && !m.delegate), big = g.filter((m) => m.money && m.money.rec >= 50000);
    POOL[ch] = {
      present: g.filter((m) => m.elig >= 50 && m.id !== SPEAKER).map((m) => m.present),
      unity: g.filter((m) => m.unity != null && m.unityN >= 50).map((m) => m.unity),
      small: big.filter((m) => m.smallShare != null).map((m) => m.smallShare),
      pacShare: big.map((m) => m.pacShare),
      trades: g.map((m) => m.tradeN), rev: g.map((m) => m.revN), comm: g.map((m) => m.commTrades),
    };
  });
  return { list, POOL };
}

export type Story = { cat: 'money' | 'stocks' | 'votes' | 'influence' | 'ethics'; big: string | number; text: string; w: number; small?: boolean };

export function standouts(m: Mem, list: Mem[], POOL: Record<string, Pool>): Story[] {
  if (m.delegate) return [];
  const P = POOL[m.chamber], out: Story[] = [], she = m.chamber === 'Senate' ? 'senators' : 'House members';
  const top = (p: number) => Math.floor(p * 100);
  const vs = (p: number, who: string) => (p >= 0.995 ? `The most among ${who}.` : `More than ${top(p)}% of ${who}.`);
  if (m.missed != null && m.elig >= 50) { const p = share(P.present.map((x) => 1 - x), m.missed); if (p >= 0.9) out.push({ cat: 'votes', big: pct(m.missed, 1), text: `of votes missed. ${vs(p, she)}`, w: p }); }
  if (m.tradeN) { const p = share(POOL.House.trades.concat(POOL.Senate.trades), m.tradeN); if (p >= 0.9) out.push({ cat: 'stocks', big: ord(m.tradeN), text: `stock trades since January 2025. ${vs(p, 'Congress')}`, w: p + 0.01 }); }
  if (m.commTrades >= 3) out.push({ cat: 'stocks', big: ord(m.commTrades), text: `trades in industries ${m.her || 'their'} committees oversee, like ${Object.keys(m.oversees || {}).slice(0, 2).map((s) => s.toLowerCase()).join(' and ')}.`, w: 0.97 });
  if (m.breaks != null) { const p = share(P.unity.map((x) => 1 - x), m.breaks); if (p >= 0.9) out.push({ cat: 'votes', big: pct(m.breaks, 0), text: `of the time voted against ${PN[m.caucus]}s when the parties split. More independent than ${top(p)}% of ${she}.`, w: p }); }
  if (m.smallShare != null && m.money?.rec >= 50000) {
    const p = share(P.small, m.smallShare);
    if (p >= 0.9) out.push({ cat: 'money', big: pct(m.smallShare), text: `of campaign money came from small donors giving under $200. Higher than ${top(p)}% of ${she}.`, w: p - 0.02 });
    else if (p <= 0.1) out.push({ cat: 'money', big: pct(m.smallShare), text: `of campaign money came from small donors. Lower than ${100 - top(p)}% of ${she}.`, w: 1 - p - 0.02 });
  }
  if (m.pacShare != null && m.money?.rec >= 50000) { const p = share(P.pacShare, m.pacShare); if (p >= 0.9) out.push({ cat: 'money', big: pct(m.pacShare), text: `of campaign money came from PACs, which are funded by companies, unions and interest groups. Higher than ${top(p)}% of ${she}.`, w: p - 0.02 }); }
  if (m.money?.rec) { const arr = list.filter((x) => x.chamber === m.chamber && x.money).map((x) => x.money.rec); const p = share(arr, m.money.rec); if (p >= 0.95) out.push({ cat: 'money', big: M(m.money.rec), text: `raised for the 2026 election cycle. More than ${top(p)}% of ${she}.`, w: p - 0.03 }); }
  if (m.revN >= 3) { const p = share(P.rev, m.revN); if (p >= 0.85) out.push({ cat: 'influence', big: m.revN, text: `people who once worked for ${m.last} are now registered lobbyists.`, w: p - 0.01 }); }
  if (m.ethN) { const e = m.ethics[0]; out.unshift({ cat: 'ethics', big: e[1], text: `House Ethics Committee, ${fmtISO(e[0])}. A review is not a finding of wrongdoing.`, w: 2, small: true }); }
  return out.sort((a, b) => b.w - a.w).slice(0, 4);
}

/** "The short version" paragraph (friendly.js plainMember). The careers-based parts (committee role, laws passed) are added once careers are ported. */
export function plainMember(m: Mem, POOL: Record<string, Pool>, c?: Mem | null): string {
  const P = POOL[m.chamber], peers = m.chamber === 'Senate' ? 'senators' : 'House members', L = m.last, out: string[] = [];
  const seat = m.chamber === 'Senate' ? `senator from ${m.stateName}` : m.delegate ? `delegate from ${m.stateName}` : !m.district ? `representative for all of ${m.stateName}` : `representative for ${m.stateName}’s ${nth(m.district)} district`;
  const role = ((c?.lr || []) as any[]).filter((r) => (r[2] || 0) >= 2026).map((r) => r[0])[0];
  out.push(`${m.first} ${L} is ${m.party === 'I' ? 'an' : 'a'} ${PADJ[m.party] || ''} ${seat}${role ? ` and ${role}` : ''}, in Congress since ${m.since}.`);
  if (m.id !== SPEAKER && !m.delegate && m.missed != null && P.present.length) {
    const mp = share(P.present.map((x) => 1 - x), m.missed);
    out.push(mp >= 0.75 ? `${L} misses more votes than ${Math.round(mp * 100)}% of ${peers}.` : mp <= 0.25 ? `${L} almost never misses a vote.` : `${L} shows up for votes about as often as most ${peers}.`);
    if (m.unity != null && share(P.unity, m.unity) <= 0.1) out.push(`${L} breaks with ${m.party === 'I' ? 'the party they caucus with' : 'their party'} more often than almost any other member.`);
  }
  const f = m.money;
  if (f && f.rec > 0) {
    const sm = m.smallShare || 0, pc = m.pacShare || 0, bg = Math.max(0, (f.indiv - (f.small || 0)) / f.rec);
    const top = sm >= bg && sm >= pc ? 'small donors giving $200 or less' : pc >= bg ? 'PACs and other groups' : 'donors giving more than $200';
    const ind = topIndustry(m);
    out.push(`${L} raised ${M(f.rec)} in the 2025⁠–⁠26 election cycle, mostly from ${top}${ind ? `; the biggest industry giving is ${ind[0].toLowerCase()}` : ''}.`);
  }
  if (!m.tradeN) out.push('No stock trades reported since January 2025.');
  else { const tp = share(P.trades, m.tradeN); out.push(`${tp >= 0.9 ? `${L} is one of Congress’s most active stock traders, with` : `${L} reported`} ${ord(m.tradeN)} stock trade${m.tradeN > 1 ? 's' : ''} since January 2025${m.commTrades ? `, ${m.commTrades} in industries their committees oversee` : ''}.`); }
  if (c?.laws) out.push(`Over their career, ${ord(c.laws)} bill${c.laws > 1 ? 's' : ''} they wrote became law.`);
  return out.join(' ');
}

/** Career record = the small row plus its detail, with the same derived fields as hist.js prepPerson. */
export function prepCareer(light: Mem, detail?: Mem | null): Mem {
  const p: Mem = { ...light, ...(detail || {}) };
  const cong = (p.t || []).filter((t: any[]) => t[0] === 'H' || t[0] === 'S');
  const span = new Set<number>();
  cong.forEach((t: any[]) => { for (let y = t[1]; y < (t[2] || 2027); y++) span.add(y); });
  p.years = p.cd ? Math.floor(p.cd / 365.25) : span.size;
  p.chambers = [...new Set(cong.map((t: any[]) => t[0]))];
  p.laws = p.bl?.law ?? null;
  p.raisedAll = (p.fec || []).reduce((a: number, x: any[]) => a + x[1], 0) || null;
  return p;
}

/* ---- bills a member voted on that groups lobbied (core.js lobbiedVotes), from the same tables ---- */
let lobbyCache: Promise<{ passage: Record<string, string[]>; bills: Record<string, { n: number }>; periods: string }> | null = null;
export const lobbyData = () => lobbyCache || (lobbyCache = dbGet<{ key: string; value: any }[]>('app_meta?select=key,value&key=in.(passage,lobbied_bills,lobby)').then((rows) => {
  const g = (k: string) => rows.find((r) => r.key === k)?.value;
  return { passage: g('passage') || {}, bills: g('lobbied_bills') || {}, periods: g('lobby')?.periods || '' };
}));
export async function lobbiedVotes(m: Mem): Promise<{ n: number; b: string; c: string; r: any }[]> {
  const { passage, bills } = await lobbyData();
  const ids: string[] = passage[m.chamber] || [], pv: string = m.pv || '';
  const voted = ids.map((id, i) => ({ id, c: pv[i] })).filter((x) => x.c && x.c !== '.');
  if (!voted.length) return [];
  const rcs = await dbGet<{ id: string; data: any }[]>(`roll_calls?select=id,data&id=in.(${voted.map((v) => v.id).join(',')})`);
  const byRc = Object.fromEntries(rcs.map((r) => [r.id, r.data]));
  const seen = new Set<string>(), out: { n: number; b: string; c: string; r: any }[] = [];
  voted.map((v) => { const r = byRc[v.id]; const b = r ? billKey(r.b) : ''; return { b, c: v.c, r, n: bills[b]?.n || 0 }; })
    .filter((x) => x.r && x.n).sort((a, b) => b.n - a.n || b.r.d.localeCompare(a.r.d))
    .forEach((x) => { if (!seen.has(x.b)) { seen.add(x.b); out.push(x); } });
  return out.slice(0, 8);
}
export const lobbyPeriods = async () => (await lobbyData()).periods;
