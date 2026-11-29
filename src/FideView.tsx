import { K_OPTIONS, NORMS, TITLES, expected, norm, performance, ratingChange, type NormGame, type NormKind, type Title } from './fide.ts';
import { Field, ResultSelect, Stat, fmtNum, fmtScore, fmtSigned, gameCount, num, resize, signClass, useStored, type Result } from './ui.tsx';

interface Row {
  rating: string;
  title: Title | '';
  fed: string;
  result: Result;
}

interface State {
  rating: string;
  k: string;
  fed: string;
  games: string;
  rows: Row[];
}

const blank = (): Row => ({ rating: '', title: '', fed: '', result: '' });
const INITIAL: State = { rating: '', k: '20', fed: '', games: '9', rows: [] };

export function FideView() {
  const [s, set] = useStored<State>('ratingcalc.fide', INITIAL);
  const n = gameCount(s.games);
  const rows = resize(s.rows, n, blank);
  const kOpt = K_OPTIONS.find((o) => o.id === s.k) ?? K_OPTIONS[1];
  const own = num(s.rating);

  const setRow = (i: number, patch: Partial<Row>) => set({ ...s, rows: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  // Games with a result. Opponents without a rating are unrated: they don't move your rating,
  // and count as 1400 for norms.
  const played = rows.map((r) => ({ rating: num(r.rating), title: r.title || undefined, fed: r.fed || undefined, score: Number(r.result), has: r.result !== '' })).filter((g) => g.has);
  const rated = played.filter((g): g is typeof g & { rating: number } => g.rating !== undefined);
  const change = own !== undefined && rated.length ? ratingChange(own, kOpt, rated) : null;
  const perf = performance(rated);
  const totalScore = played.reduce((a, g) => a + g.score, 0);
  const normGames: NormGame[] = played.map(({ rating, title, fed, score }) => ({ rating, title, fed, score }));
  const normResults = (Object.keys(NORMS) as NormKind[]).map((k) => norm(k, normGames, s.fed));
  const unrated = played.length - rated.length;

  return (
    <div className="calc">
      <div className="calc-main">
        <section className="card">
          <div className="fields">
            <Field label="your rating">
              <input type="text" inputMode="numeric" value={s.rating} placeholder="1850" onChange={(e) => set({ ...s, rating: e.target.value })} />
            </Field>
            <Field label="K factor">
              <select value={kOpt.id} onChange={(e) => set({ ...s, k: e.target.value })}>
                {K_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="games">
              <input type="text" inputMode="numeric" className="short" value={s.games} onChange={(e) => set({ ...s, games: e.target.value })} />
            </Field>
            <Field label="your fed" hint="only needed for the norm check">
              <input type="text" className="short" value={s.fed} placeholder="USA" maxLength={3} onChange={(e) => set({ ...s, fed: e.target.value.toUpperCase() })} />
            </Field>
          </div>
          <p className="muted k-blurb">
            K {kOpt.k}: {kOpt.blurb}.
            {change && change.k !== kOpt.k && ` with ${change.n} games, K × games may not pass 700, so K is ${change.k}.`}
          </p>
        </section>

        <section className="card">
          {n === 0 ? (
            <p className="muted">enter the number of games above.</p>
          ) : (
            <table className="games">
              <thead>
                <tr>
                  <th>#</th>
                  <th>opponent rating</th>
                  <th>title</th>
                  <th>fed</th>
                  <th>result</th>
                  <th className="right grow">expected</th>
                  <th className="right">change</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const opp = num(r.rating);
                  const pd = own !== undefined && opp !== undefined ? expected(own, opp) : undefined;
                  const delta = pd !== undefined && r.result !== '' && change ? change.k * (Number(r.result) - pd) : undefined;
                  return (
                    <tr key={i}>
                      <td className="idx">{i + 1}</td>
                      <td>
                        <input type="text" inputMode="numeric" value={r.rating} placeholder={r.result ? 'unrated' : ''} aria-label={`game ${i + 1} opponent rating`} onChange={(e) => setRow(i, { rating: e.target.value })} />
                      </td>
                      <td>
                        <select value={r.title} aria-label={`game ${i + 1} opponent title`} onChange={(e) => setRow(i, { title: e.target.value as Title | '' })}>
                          <option value="">–</option>
                          {TITLES.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input type="text" className="fed" value={r.fed} maxLength={3} aria-label={`game ${i + 1} opponent federation`} onChange={(e) => setRow(i, { fed: e.target.value.toUpperCase() })} />
                      </td>
                      <td>
                        <ResultSelect value={r.result} label={`game ${i + 1} result`} onChange={(result) => setRow(i, { result })} />
                      </td>
                      <td className="right num-cell">{pd === undefined ? '' : pd.toFixed(2)}</td>
                      <td className={`right num-cell ${signClass(delta)}`}>{delta === undefined ? '' : fmtSigned(delta)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {unrated > 0 && <p className="muted table-note">{unrated} game{unrated > 1 ? 's' : ''} against unrated opponents: not rated, but counted at 1400 for norms.</p>}
        </section>
      </div>

      <aside className="summary">
        <h3>rating change</h3>
        <div className={`big ${signClass(change?.change)}`}>{change ? fmtSigned(change.change) : '–'}</div>
        <p className="muted">
          {own === undefined
            ? 'enter your rating to see the change'
            : change
              ? `${fmtNum(own)} → ${fmtNum(own + change.change)}`
              : 'enter a result and opponent rating'}
        </p>
        <ul className="stats">
          <Stat label="score" value={played.length ? `${fmtScore(totalScore)} / ${played.length}` : '–'} />
          <Stat label="expected" value={change ? change.expected.toFixed(2) : '–'} sub={change ? `K ${change.k} × (${fmtScore(change.score)} − ${change.expected.toFixed(2)})` : undefined} />
          <Stat label="performance" value={perf ? fmtNum(perf.rp) : '–'} sub={perf ? `avg ${perf.ra}, ${Math.round(perf.p * 100)}%${perf.p === 1 || perf.p === 0 ? ' (dp ±800 is notional)' : ''}` : undefined} />
        </ul>

        <h3 className="norms-head">norms</h3>
        <ul className="norms">
          {normResults.map((r) => {
            const failing = r.checks.filter((c) => c.ok === false);
            return (
              <li key={r.kind} className={r.ok ? 'ok' : r.possible ? 'maybe' : ''}>
                <details>
                  <summary>
                    <span className="norm-name">{r.kind}</span>
                    <span className="norm-state">{r.ok ? 'norm ✓' : r.possible ? 'check feds' : failing.length === 1 ? `${failing[0].label}` : `${failing.length} short`}</span>
                    <span className="norm-rp">{played.length ? r.rp : ''}</span>
                  </summary>
                  <ul className="checks">
                    {r.checks.map((c) => (
                      <li key={c.label} className={c.ok === null ? 'unknown' : c.ok ? 'pass' : 'fail'}>
                        <span>{c.ok === null ? '?' : c.ok ? '✓' : '✗'}</span> {c.label}: {c.detail}
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
        <p className="muted">click a norm for its checklist. performance here uses the norm rules (unrated = 1400, lowest opponent raised to the floor). not checked: event-level rules (27+ games in the event, format, &gt;13 rounds).</p>
      </aside>
    </div>
  );
}
