# rating calculator

Chess rating calculator for **FIDE** and **US Chess**: rating change, performance rating, and norms.
Everything runs in the browser; inputs are remembered in localStorage.

```
npm install
npm run dev      # http://127.0.0.1:5175
npm test
npm run build    # static site in dist/
```

Pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`; set Settings → Pages →
Source to "GitHub Actions" once).

## FIDE (`src/fide.ts`)

From the FIDE Rating Regulations applied from 1 March 2024 and the Title Regulations of 1 January 2024.

- **Expected score** from table 8.1.2; rating differences over 400 count as 400.
- **Change** = K × (score − Σ expected), over games against rated opponents.
- **K**: 40 (new until 30 games, or under 18 and under 2300), 20 (under 2400), 10 (ever 2400+),
  20 for rapid/blitz. For standard, K × games ≤ 700 (K drops to ⌊700 / n⌋).
- **Performance** Rp = Ra + dp, Ra the opponents' average (rounded), dp from table 8.1.1 with
  the percentage rounded to a whole number.
- **Norms** (GM / IM / WGM / WIM): 9+ games; Rp ≥ 2600 / 2450 / 2400 / 2250; Ra ≥ 2380 / 2230 /
  2180 / 2030; score ≥ 35%; ⅓ (min 3) title-holders; ≥ 50% titled (not CM/WCM); federation mix.
  Unrated opponents count as 1400, and the lowest opponent below 2200 / 2050 / 2000 / 1850 is
  raised to it. Event-level rules (27+ games in the event, format, > 13 rounds) aren't checked.

## US Chess (`src/uscf.ts`)

From "The US Chess Rating System" (Glickman & Doan, 26 July 2025) and "The US Chess Title System".

- **Effective games** N′ = min(N, N*), N* = 50 / √(0.662 + 0.00000739 (2569 − R)²) (50 above 2355).
- **Standard formula** (more than 8 prior games, not all wins/losses):
  K = 800 / (N′ + m), Rs = R0 + K(S − E) + max(0, K(S − E) − B√max(m, 4)), B = 10 (from
  1 Jan 2025), no bonus under 3 games. Dual-rated events lower K above 2200.
- **Special formula** (8 or fewer prior games, all wins/losses, or unrated): solves
  N′·PWe(R, R0′) + Σ PWe(R, Ri) = S′ with the linear PWe; capped at 2700.
- Floors: 100, or the floor you enter.
- **Performance**: the special formula with no prior.
- **Norms** (1200–2400): 4+ games, score − Σ C_i > 1 (strictly), C_i the generous norm credit.
  US Chess uses opponents' post-event ratings for this.
