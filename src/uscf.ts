/**
 * US Chess regular ratings, from "The US Chess Rating System" (Glickman & Doan, 26 July 2025),
 * and norms from "The US Chess Title System".
 */

/** Bonus threshold, effective 1 January 2025. */
export const BONUS_B = 10;
/** The special (provisional) formula never gives more than this. */
export const SPECIAL_CAP = 2700;

export const winExp = (r: number, ri: number) => 1 / (1 + 10 ** (-(r - ri) / 400));

/** N′: prior games, capped by N* (which depends on the rating; at most 50). */
export function effectiveGames(r0: number, n: number): number {
  const star = r0 > 2355 ? 50 : 50 / Math.sqrt(0.662 + 0.00000739 * (2569 - r0) ** 2);
  return Math.min(n, star);
}

/** Provisional winning expectancy: a straight line from 0 at Ri − 400 to 1 at Ri + 400. */
export function pwe(r: number, ri: number): number {
  if (r <= ri - 400) return 0;
  if (r >= ri + 400) return 1;
  return 0.5 + (r - ri) / 800;
}

/**
 * The R where N′·PWe(R, R0′) + Σ PWe(R, Ri) = S′. When a whole range of ratings fits (e.g. all
 * wins), take `tie` if it's in the range, else the end nearest it.
 */
export function specialRating(opps: number[], target: number, prior: { rating: number; weight: number } | null, tie: number): number {
  const w = prior?.weight ?? 0;
  const f = (r: number) => (prior && w ? w * pwe(r, prior.rating) : 0) + opps.reduce((a, ri) => a + pwe(r, ri), 0) - target;
  const knots = [...new Set([...(prior && w ? [prior.rating - 400, prior.rating + 400] : []), ...opps.flatMap((ri) => [ri - 400, ri + 400])])].sort((a, b) => a - b);
  const fs = knots.map(f);
  const EPS = 1e-7;
  const at = (a: number, b: number) => knots[a] + ((0 - fs[a]) / (fs[b] - fs[a])) * (knots[b] - knots[a]);

  const j = fs.findIndex((v) => v >= -EPS);
  const lo = j <= 0 ? (j === 0 ? -Infinity : knots[knots.length - 1]) : at(j - 1, j);
  let k = -1;
  fs.forEach((v, i) => v <= EPS && (k = i));
  const hi = k === -1 ? knots[0] : k === knots.length - 1 ? Infinity : at(k, k + 1);

  if (hi - lo < 1e-6) return (lo + hi) / 2;
  if (tie >= lo && tie <= hi) return tie;
  return Math.abs(tie - lo) <= Math.abs(tie - hi) ? lo : hi;
}

export type PrevResults = 'mixed' | 'wins' | 'losses';

export interface UscfInput {
  /** Undefined for an unrated player. */
  rating?: number;
  /** Rated games before this event. */
  prior: number;
  /** Whether every earlier rated game was a win, or every one a loss. */
  prev: PrevResults;
  /** Dual-rated event (G/30 to G/65) — lowers K for players over 2200. */
  dual: boolean;
  /** Your rating floor, if you have one above 100. */
  floor?: number;
}

export interface UscfGame {
  rating: number;
  score: number;
}

export interface UscfResult {
  formula: 'standard' | 'special';
  m: number;
  score: number;
  nEff: number;
  k?: number;
  expected?: number;
  bonus?: number;
  /** Before the floor. */
  raw: number;
  rating: number;
  change?: number;
  capped: boolean;
  floored: boolean;
}

export function rate(input: UscfInput, games: UscfGame[]): UscfResult | null {
  const m = games.length;
  if (!m) return null;
  const opps = games.map((g) => g.rating);
  const score = sum(games.map((g) => g.score));
  const unrated = input.rating === undefined;
  const r0 = input.rating ?? sum(opps) / m;
  const n = unrated ? 0 : input.prior;
  const nEff = effectiveGames(r0, n);
  const special = unrated || n <= 8 || input.prev !== 'mixed';

  let raw: number;
  let capped = false;
  const out: Partial<UscfResult> = {};
  if (special) {
    const prev = unrated ? 'mixed' : input.prev;
    const r0p = prev === 'wins' ? r0 - 400 : prev === 'losses' ? r0 + 400 : r0;
    const target = score + (prev === 'wins' ? nEff : prev === 'losses' ? 0 : nEff / 2);
    raw = specialRating(opps, target, { rating: r0p, weight: nEff }, r0);
    if (raw > SPECIAL_CAP) {
      raw = SPECIAL_CAP;
      capped = true;
    }
  } else {
    const k = input.dual && r0 > 2200 ? (r0 < 2500 ? (800 * (6.5 - 0.0025 * r0)) / (nEff + m) : 200 / (nEff + m)) : 800 / (nEff + m);
    const e = sum(opps.map((ri) => winExp(r0, ri)));
    const base = k * (score - e);
    const bonus = m >= 3 ? Math.max(0, base - BONUS_B * Math.sqrt(Math.max(m, 4))) : 0;
    raw = r0 + base + bonus;
    Object.assign(out, { k, expected: e, bonus });
  }
  const floor = Math.max(100, input.floor ?? 0);
  const rating = Math.max(raw, floor);
  return {
    formula: special ? 'special' : 'standard',
    m,
    score,
    nEff,
    ...out,
    raw,
    rating,
    change: unrated ? undefined : rating - r0,
    capped,
    floored: raw < floor,
  };
}

/** Performance: the rating that, by the provisional formula, expects exactly your score. */
export function performance(games: UscfGame[]): number | null {
  if (!games.length) return null;
  const opps = games.map((g) => g.rating);
  return specialRating(opps, sum(games.map((g) => g.score)), null, sum(opps) / opps.length);
}

// ---- norms ----

export const NORM_LEVELS = [
  { level: 2400, title: 'senior master', note: 'title also needs an established 2400' },
  { level: 2200, title: 'life master', note: 'title also needs an established 2200' },
  { level: 2000, title: 'candidate master', note: 'title also needs an established 2000' },
  { level: 1800, title: '1st category' },
  { level: 1600, title: '2nd category' },
  { level: 1400, title: '3rd category' },
  { level: 1200, title: '4th category' },
];

/** What a norm-level player is credited with against one opponent (deliberately generous low down). */
export function normCredit(level: number, ri: number): number {
  const d = level - ri;
  if (d <= -400) return 0;
  if (d <= 0) return 0.5 + d / 800;
  if (d <= 200) return 0.5 + d / 400;
  return 1;
}

export interface UscfNorm {
  level: number;
  title: string;
  note?: string;
  credit: number;
  /** Score − credit; a norm needs more than 1. */
  margin: number;
  ok: boolean;
}

/** Norms need 4+ games; S − ΣC must be strictly greater than 1. */
export function norms(games: UscfGame[]): UscfNorm[] {
  const score = sum(games.map((g) => g.score));
  return NORM_LEVELS.map((l) => {
    const credit = sum(games.map((g) => normCredit(l.level, g.rating)));
    const margin = score - credit;
    return { ...l, credit, margin, ok: games.length >= 4 && margin > 1 + 1e-9 };
  });
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
