/**
 * FIDE ratings, from the FIDE Rating Regulations applied from 1 March 2024 (B.02) and the
 * Title Regulations effective 1 January 2024 (B.01, for norms).
 */

/** 8.1.1: a fractional score p (in hundredths, .50 upward) → rating difference dp. Below .50 it's mirrored. */
const DP = [
  0, 7, 14, 21, 29, 36, 43, 50, 57, 65, 72, 80, 87, 95, 102, 110, 117, 125, 133, 141, 149, 158, 166, 175, 184, 193, 202, 211, 220, 230, 240,
  251, 262, 273, 284, 296, 309, 322, 336, 351, 366, 383, 401, 422, 444, 470, 501, 538, 589, 677, 800,
];

/**
 * 8.1.2: the largest rating difference D at which the higher-rated player's expected score is
 * .50, .51, … .99 (so 0–3 → .50, 4–10 → .51, …, 620–735 → .99; above 735 it would be 1).
 */
const PD_MAX_D = [
  3, 10, 17, 25, 32, 39, 46, 53, 61, 68, 76, 83, 91, 98, 106, 113, 121, 129, 137, 145, 153, 162, 170, 179, 188, 197, 206, 215, 225, 235, 245,
  256, 267, 278, 290, 302, 315, 328, 344, 357, 374, 391, 411, 432, 456, 484, 517, 559, 619, 735,
];

/** Round to the nearest whole number, .5 rounding up (with a little slack for floating point). */
export const roundHalfUp = (x: number) => Math.floor(x + 0.5 + 1e-9);

/** dp for a fractional score p (0–1), with p rounded to the nearest hundredth. */
export function dp(p: number): number {
  const h = roundHalfUp(p * 100);
  return h >= 50 ? DP[h - 50] : -DP[50 - h];
}

/** A player's expected score against an opponent (PD). Differences over 400 count as 400 (8.3.1). */
export function expected(own: number, opp: number): number {
  const d = Math.min(Math.round(Math.abs(own - opp)), 400);
  const i = PD_MAX_D.findIndex((max) => d <= max);
  const high = (50 + (i < 0 ? 50 : i)) / 100;
  return own >= opp ? high : Math.round((1 - high) * 100) / 100;
}

export interface KOption {
  id: string;
  k: number;
  label: string;
  blurb: string;
  /** Standard ratings: K × games may not exceed 700 in a rating period (8.3.3). */
  cap700: boolean;
}

export const K_OPTIONS: KOption[] = [
  { id: '40', k: 40, label: '40 · new or junior', blurb: 'new to the rating list, until 30 rated games; or under 18 (through the end of that year) and rated under 2300', cap700: true },
  { id: '20', k: 20, label: '20 · under 2400', blurb: 'rating has stayed under 2400', cap700: true },
  { id: '10', k: 10, label: '10 · reached 2400', blurb: 'has had a published rating of 2400 or more, even if it has dropped since', cap700: true },
  { id: 'rb', k: 20, label: '20 · rapid / blitz', blurb: 'everyone, in rapid and blitz', cap700: false },
];

/** K after the 700 rule: the largest whole number with K × n ≤ 700. */
export function effectiveK(opt: KOption, n: number): number {
  return opt.cap700 && n > 0 && opt.k * n > 700 ? Math.floor(700 / n) : opt.k;
}

export interface RatedGame {
  rating: number;
  score: number;
}

export interface Change {
  k: number;
  n: number;
  score: number;
  expected: number;
  change: number;
}

/** 8.3.2: ΣΔR × K over the games against rated opponents. */
export function ratingChange(own: number, opt: KOption, games: RatedGame[]): Change {
  const n = games.length;
  const k = effectiveK(opt, n);
  const score = sum(games.map((g) => g.score));
  const exp = sum(games.map((g) => expected(own, g.rating)));
  return { k, n, score, expected: exp, change: k * (score - exp) };
}

export interface Performance {
  n: number;
  score: number;
  ra: number;
  p: number;
  rp: number;
}

/** Performance rating Rp = Ra + dp, Ra being the opponents' average rounded to a whole number. */
export function performance(games: RatedGame[]): Performance | null {
  const n = games.length;
  if (!n) return null;
  const score = sum(games.map((g) => g.score));
  const ra = roundHalfUp(sum(games.map((g) => g.rating)) / n);
  const p = score / n;
  return { n, score, ra, p, rp: ra + dp(p) };
}

// ---- norms (Title Regulations 1.4) ----

export const TITLES = ['GM', 'IM', 'FM', 'CM', 'WGM', 'WIM', 'WFM', 'WCM'] as const;
export type Title = (typeof TITLES)[number];
/** Titled for the 50% rule (1.4.5a): everything but CM and WCM. */
const TITLED: Title[] = ['GM', 'IM', 'FM', 'WGM', 'WIM', 'WFM'];

export type NormKind = 'GM' | 'IM' | 'WGM' | 'WIM';

export const NORMS: Record<NormKind, { rp: number; ra: number; floor: number; holders: Title[]; holderLabel: string }> = {
  GM: { rp: 2600, ra: 2380, floor: 2200, holders: ['GM'], holderLabel: 'GMs' },
  IM: { rp: 2450, ra: 2230, floor: 2050, holders: ['GM', 'IM'], holderLabel: 'IMs or GMs' },
  WGM: { rp: 2400, ra: 2180, floor: 2000, holders: ['GM', 'IM', 'WGM'], holderLabel: 'WGMs, IMs or GMs' },
  WIM: { rp: 2250, ra: 2030, floor: 1850, holders: ['GM', 'IM', 'WGM', 'WIM'], holderLabel: 'WIMs or higher' },
};

export interface NormGame {
  /** Undefined for an unrated opponent, who counts as 1400 (1.4.6d). */
  rating?: number;
  title?: Title;
  fed?: string;
  score: number;
}

export interface Check {
  label: string;
  /** null: couldn't be checked from what's entered. */
  ok: boolean | null;
  detail: string;
}

export interface NormResult {
  kind: NormKind;
  ok: boolean;
  /** Every requirement passes except ones that couldn't be checked. */
  possible: boolean;
  ra: number;
  rp: number;
  checks: Check[];
}

export function norm(kind: NormKind, games: NormGame[], ownFed?: string): NormResult {
  const req = NORMS[kind];
  const n = games.length;
  const ratings = games.map((g) => g.rating ?? 1400);
  // 1.4.6b–c: only the lowest-rated opponent below the floor is raised to it.
  if (n) {
    const low = ratings.indexOf(Math.min(...ratings));
    ratings[low] = Math.max(ratings[low], req.floor);
  }
  const score = sum(games.map((g) => g.score));
  const p = n ? score / n : 0;
  const ra = n ? roundHalfUp(sum(ratings) / n) : 0;
  const rp = ra + dp(p);

  const holders = games.filter((g) => g.title && req.holders.includes(g.title)).length;
  const needHolders = Math.max(3, Math.ceil(n / 3));
  const titled = games.filter((g) => g.title && TITLED.includes(g.title)).length;
  const needTitled = Math.ceil(n / 2);

  const checks: Check[] = [
    { label: 'games', ok: n >= 9, detail: `${n} (needs 9)` },
    { label: 'performance', ok: rp >= req.rp, detail: `${rp} (needs ${req.rp})` },
    { label: 'opponents’ average', ok: ra >= req.ra, detail: `${ra} (needs ${req.ra})` },
    { label: 'score', ok: p >= 0.35 - 1e-9, detail: `${fmt(p * 100, 1)}% (needs 35%)` },
    { label: req.holderLabel, ok: holders >= needHolders, detail: `${holders} (needs ${needHolders})` },
    { label: 'titled opponents', ok: titled >= needTitled, detail: `${titled} (needs ${needTitled}, not counting CM/WCM)` },
    federationCheck(games, n, ownFed),
  ];
  return {
    kind,
    ok: checks.every((c) => c.ok === true),
    possible: checks.every((c) => c.ok !== false),
    ra,
    rp,
    checks,
  };
}

/** 1.4.3–1.4.4: two other federations, ≤ 3/5 from your own, ≤ 2/3 from any one. */
function federationCheck(games: NormGame[], n: number, ownFed?: string): Check {
  const own = ownFed?.trim().toUpperCase();
  const feds = games.map((g) => g.fed?.trim().toUpperCase() ?? '');
  if (!own || feds.some((f) => !f)) return { label: 'federations', ok: null, detail: 'enter yours and every opponent’s to check' };
  const counts = new Map<string, number>();
  for (const f of feds) counts.set(f, (counts.get(f) ?? 0) + 1);
  const others = [...counts.keys()].filter((f) => f !== own && f !== 'FID').length;
  const fromOwn = counts.get(own) ?? 0;
  const most = Math.max(...counts.values());
  const problems = [
    others < 2 && `${others} other federation${others === 1 ? '' : 's'} (needs 2)`,
    fromOwn > Math.floor((3 * n) / 5) && `${fromOwn} from ${own} (max ${Math.floor((3 * n) / 5)})`,
    most > Math.floor((2 * n) / 3) && `${most} from one federation (max ${Math.floor((2 * n) / 3)})`,
  ].filter((x): x is string => !!x);
  return { label: 'federations', ok: problems.length === 0, detail: problems.length ? problems.join('; ') : `${others} other federations` };
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const fmt = (x: number, d: number) => String(Math.round(x * 10 ** d) / 10 ** d);
