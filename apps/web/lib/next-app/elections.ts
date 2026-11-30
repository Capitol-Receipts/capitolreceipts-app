// Election helpers, ported from public/app/js/elections.js.
import { ST } from './format';

export type Cand = { n: string; p: string; pl?: string; bg?: string; img?: string; inc?: boolean; win?: boolean; pc?: number };
export type Race = {
  id: string; o: 'S' | 'H'; st: string; d?: number; sp?: boolean; pvi?: string; ot?: number; c: Cand[];
  res?: { w: string; p: string; pc?: number; m?: number; flip?: boolean; bg?: string };
};

export const M = (n: number | string) => {
  const v = +n || 0, a = Math.abs(v);
  return (v < 0 ? '-' : '') + (a >= 1e9 ? '$' + (a / 1e9).toFixed(1).replace(/\.0$/, '') + 'B' : a >= 1e6 ? '$' + (a / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : a >= 1e3 ? '$' + Math.round(a / 1e3) + 'K' : '$' + Math.round(a));
};
export const ord = (n: number) => (+n || 0).toLocaleString('en-US');
export const ELECTION_DAY = '2026-11-03';
export const RESADJ: Record<string, string> = { D: 'Democratic', R: 'Republican', L: 'Libertarian', G: 'Green', I: 'Independent' };
export const pc = (p?: string) => (p === 'D' || p === 'R' ? p : 'I');
export const lastName = (n: string) => n.split(' ').filter((w) => !/^(Jr\.?|Sr\.?|II|III|IV)$/.test(w)).slice(-1)[0] || n;
export const raceName = (r: Race) => (r.o === 'S' ? `${ST[r.st]} Senate${r.sp ? ' (special)' : ''}` : `${ST[r.st]} ${r.d === 0 ? 'at-large' : 'District ' + r.d}`);
export const pviNum = (p?: string) => (!p || p[0] === 'E' ? 0 : +(p.split('+')[1] || 0));
export const pviText = (p?: string) => {
  if (!p) return '';
  const n = +(p.split('+')[1] || 0);
  if (p[0] === 'E' || !n) return 'Evenly split district';
  return `Leans ${p[0] === 'R' ? 'Republican' : 'Democratic'} by ${n} pt${n === 1 ? '' : 's'}`;
};
export const leadPair = (r: Race) => {
  const m = r.c.filter((c) => c.p === 'D' || c.p === 'R');
  return (m.length ? m : r.c).slice(0, 2);
};
export const competitive = (r: Race) => pviNum(r.pvi) <= 5 || (r.ot || 0) >= 2e6;
export const toWatch = (races: Race[], n: number) =>
  races.filter((r) => competitive(r) && leadPair(r).length === 2).sort((a, b) => (b.ot || 0) - (a.ot || 0)).slice(0, n);
export const resShort = (r: Race) => (r.res ? `${lastName(r.res.w)} won` + (r.res.m != null ? ` by ${r.res.m.toFixed(1).replace(/\.0$/, '')} pts` : '') : '');
export const resTagText = (r: Race) => (r.res ? (r.res.flip ? (RESADJ[r.res.p] || 'Party') + ' gain' : (RESADJ[r.res.p] || '') + ' hold') : '');
export const splitOf = (R: Race[]) => {
  const t = { D: 0, R: 0, O: 0, n: 0, flipD: 0, flipR: 0 };
  R.forEach((r) => {
    if (!r.res) { t.n++; return; }
    const k = r.res.p === 'D' || r.res.p === 'R' ? r.res.p : 'O';
    t[k]++;
    if (r.res.flip) { if (r.res.p === 'D') t.flipD++; else if (r.res.p === 'R') t.flipR++; }
  });
  return t;
};
export const daysToElection = () => Math.ceil((new Date(ELECTION_DAY + 'T12:00:00').getTime() - Date.now()) / 864e5);
export const candImg = (u?: string) => (/^https:\/\/upload\.wikimedia\.org\//.test(u || '') ? '/api/cimg?u=' + encodeURIComponent(u as string) : u);
export const initials = (name: string) =>
  name.split(/\s+/).filter((w) => /^[A-Z]/i.test(w) && !/^(Jr\.?|Sr\.?|II|III|IV)$/.test(w)).map((w) => w[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
