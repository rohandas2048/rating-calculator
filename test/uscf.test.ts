import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effectiveGames, norms, performance, rate, specialRating, type UscfInput } from '../src/uscf.ts';

const base: UscfInput = { prior: 100, prev: 'mixed', dual: false };
const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
const field = (rating: number, scores: number[]) => scores.map((score) => ({ rating, score }));

test('effective games are capped by N*, at most 50', () => {
  near(effectiveGames(1500, 100), 50 / Math.sqrt(0.662 + 0.00000739 * 1069 ** 2));
  assert.equal(effectiveGames(1500, 5), 5);
  assert.equal(effectiveGames(2400, 1000), 50);
});

test('standard formula, with the bonus (B = 10)', () => {
  const r = rate({ ...base, rating: 1500 }, field(1500, [1, 1, 1, 1]))!;
  assert.equal(r.formula, 'standard');
  const nEff = effectiveGames(1500, 100);
  const k = 800 / (nEff + 4);
  near(r.k!, k);
  near(r.expected!, 2);
  near(r.bonus!, 2 * k - 10 * 2);
  near(r.rating, 1500 + 2 * k + (2 * k - 20));
});

test('no bonus under 3 games, and 3-game events use √4', () => {
  const two = rate({ ...base, rating: 1500 }, field(1500, [1, 1]))!;
  assert.equal(two.bonus, 0);
  const three = rate({ ...base, rating: 1500 }, field(1500, [1, 1, 1]))!;
  near(three.bonus!, Math.max(0, three.k! * 1.5 - 20));
});

test('dual-rated events lower K above 2200', () => {
  const plain = rate({ ...base, rating: 2300 }, field(2300, [1, 1, 1, 1]))!;
  const dual = rate({ ...base, rating: 2300, dual: true }, field(2300, [1, 1, 1, 1]))!;
  near(dual.k! / plain.k!, 6.5 - 0.0025 * 2300);
});

test('special formula: an unrated player scoring 50% gets the average', () => {
  const r = rate({ ...base, rating: undefined }, field(1500, [1, 0, 1, 0]))!;
  assert.equal(r.formula, 'special');
  near(r.rating, 1500);
  assert.equal(r.change, undefined);
});

test('special formula: unrated with all wins is 400 above the best opponent', () => {
  const r = rate({ ...base, rating: undefined }, [
    { rating: 1400, score: 1 },
    { rating: 1600, score: 1 },
  ])!;
  near(r.rating, 2000);
});

test('special formula with a prior rating weighs it as N′ games', () => {
  // 4 prior games at 1500, then 2/2 against 1500s: 4·PWe(R,1500) + 2·PWe(R,1500) = 2 + 2 → R = 1500 + 800·(4/6 − .5)
  const r = rate({ ...base, rating: 1500, prior: 4 }, field(1500, [1, 1]))!;
  assert.equal(r.formula, 'special');
  near(r.rating, 1500 + 800 * (4 / 6 - 0.5));
});

test('special formula caps at 2700 and the floor is 100', () => {
  assert.equal(rate({ ...base, rating: undefined }, field(2500, [1, 1, 1]))!.rating, 2700);
  const low = rate({ ...base, rating: undefined }, field(300, [0, 0, 0]))!;
  assert.equal(low.rating, 100);
  assert.equal(low.floored, true);
  assert.equal(rate({ ...base, rating: 1500, floor: 1400 }, field(1500, [0, 0, 0, 0, 0, 0]))!.rating, 1400);
});

test('performance matches the 400-point rule inside the window', () => {
  near(performance(field(1600, [1, 1, 0, 0.5]))!, 1600 + (400 * 1) / 4);
  near(performance(field(1600, [1, 1, 1]))!, 2000);
});

test('specialRating picks the root, or the tie point on a flat stretch', () => {
  near(specialRating([1500], 0.75, null, 1500), 1700);
  near(specialRating([1500], 1, null, 1000), 1900); // nearest end of [1900, ∞)
});

test('norms: score − credit must be strictly more than 1, over 4+ games', () => {
  // the classic case: 3/4 against 1800s is exactly +1 over an 1800 — no 1st category norm
  const three = norms(field(1800, [1, 1, 1, 0]));
  assert.equal(three.find((n) => n.level === 1800)!.ok, false);
  near(three.find((n) => n.level === 1800)!.margin, 1);
  const better = norms(field(1800, [1, 1, 1, 0.5]));
  assert.equal(better.find((n) => n.level === 1800)!.ok, true);
  assert.equal(better.find((n) => n.level === 2000)!.ok, false); // 1800s give a 2000 a full point each
  assert.equal(norms(field(1800, [1, 1, 1])).some((n) => n.ok), false); // 3 games
});
