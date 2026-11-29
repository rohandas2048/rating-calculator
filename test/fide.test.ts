import assert from 'node:assert/strict';
import { test } from 'node:test';
import { K_OPTIONS, dp, effectiveK, expected, norm, performance, ratingChange, type NormGame } from '../src/fide.ts';

const k = (id: string) => K_OPTIONS.find((o) => o.id === id)!;

test('dp follows table 8.1.1, mirrored below .50', () => {
  assert.equal(dp(0.5), 0);
  assert.equal(dp(0.6), 72);
  assert.equal(dp(0.35), -110);
  assert.equal(dp(1), 800);
  assert.equal(dp(0), -800);
  assert.equal(dp(4.5 / 9), 0);
  assert.equal(dp(7 / 9), 220); // .78
});

test('expected score follows table 8.1.2 and caps differences at 400', () => {
  assert.equal(expected(2635, 2600), 0.55); // Portisch v Hort, D = 35
  assert.equal(expected(2600, 2635), 0.45);
  assert.equal(expected(1500, 1500), 0.5);
  assert.equal(expected(1500, 1503), 0.5);
  assert.equal(expected(1500, 1504), 0.49);
  assert.equal(expected(2000, 1600), 0.92);
  assert.equal(expected(2000, 1000), 0.92); // 1000 counts as 400
  assert.equal(expected(1000, 2000), 0.08);
});

test('the PD table tracks the normal curve it was built from', () => {
  // PD(D) ≈ Φ(D / (200√2)); the published table never strays more than a point from it.
  const phi = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));
  for (let d = 0; d <= 400; d++) assert.ok(Math.abs(expected(1000 + d, 1000) - phi(d / (200 * Math.SQRT2))) <= 0.01, `D = ${d}`);
});

test('K × games may not exceed 700, except in rapid and blitz', () => {
  assert.equal(effectiveK(k('40'), 20), 35);
  assert.equal(effectiveK(k('40'), 17), 40); // 680 ≤ 700
  assert.equal(effectiveK(k('20'), 40), 17);
  assert.equal(effectiveK(k('rb'), 40), 20);
});

test('rating change is K × (score − expected)', () => {
  const r = ratingChange(2635, k('10'), [
    { rating: 2600, score: 1 },
    { rating: 2600, score: 0.5 },
  ]);
  assert.equal(r.expected, 1.1);
  assert.ok(Math.abs(r.change - 4) < 1e-9);
});

test('performance is Ra + dp', () => {
  const p = performance([
    { rating: 2000, score: 1 },
    { rating: 2101, score: 0.5 },
    { rating: 1900, score: 1 },
    { rating: 2000, score: 0 },
  ])!;
  assert.equal(p.ra, 2000); // 2000.25 rounds down
  assert.equal(p.rp, 2095); // 2.5/4 = .625 → .63 → dp 95
});

test('a 9-round GM norm needs 7 points against a 2400 average, 6½ isn’t enough', () => {
  const field = (score7: boolean): NormGame[] =>
    Array.from({ length: 9 }, (_, i) => ({
      rating: 2400,
      title: i < 3 ? 'GM' : i < 5 ? 'IM' : undefined,
      fed: ['USA', 'IND', 'GER', 'FRA', 'ESP', 'NOR', 'USA', 'IND', 'GER'][i],
      score: i < (score7 ? 7 : 6) ? 1 : i === 6 && !score7 ? 0.5 : 0,
    }));
  const yes = norm('GM', field(true), 'USA');
  assert.equal(yes.rp, 2620);
  assert.equal(yes.ok, true);
  const no = norm('GM', field(false), 'USA');
  assert.equal(no.rp, 2566);
  assert.equal(no.ok, false);
  assert.equal(no.checks.find((c) => c.label === 'performance')!.ok, false);
});

test('only the lowest opponent is raised to the floor, and unrated count as 1400', () => {
  const games: NormGame[] = [{ score: 1 }, { rating: 2100, score: 1 }, ...Array.from({ length: 7 }, () => ({ rating: 2500, score: 0.5 }))];
  const r = norm('GM', games, 'USA');
  // the unrated 1400 is raised to 2200; the 2100 stays
  assert.equal(r.ra, Math.floor((2200 + 2100 + 7 * 2500) / 9 + 0.5));
  assert.equal(r.checks.find((c) => c.label === 'federations')!.ok, null);
});

test('federation limits', () => {
  const games: NormGame[] = Array.from({ length: 9 }, (_, i) => ({ rating: 2500, fed: i < 6 ? 'USA' : 'IND', score: 0.5 }));
  const fed = norm('IM', games, 'USA').checks.find((c) => c.label === 'federations')!;
  assert.equal(fed.ok, false); // only one other federation, and 6 > 5 from USA
});

// Abramowitz–Stegun 7.1.26
function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}
