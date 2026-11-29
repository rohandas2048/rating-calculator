import { BONUS_B, norms, performance, rate, winExp, type PrevResults } from './uscf.ts';
import { Field, ResultSelect, Stat, fmtNum, fmtScore, fmtSigned, gameCount, num, resize, signClass, useStored, type Result } from './ui.tsx';

interface Row {
  rating: string;
  result: Result;
}

interface State {
  rating: string;
  games: string;
  prior: string;
  prev: PrevResults;
  dual: boolean;
  floor: string;
  rows: Row[];
}

const blank = (): Row => ({ rating: '', result: '' });
const INITIAL: State = { rating: '', games: '4', prior: '', prev: 'mixed', dual: false, floor: '', rows: [] };

export function UscfView() {
  const [s, set] = useStored<State>('ratingcalc.uscf', INITIAL);
  const n = gameCount(s.games);
  const rows = resize(s.rows, n, blank);
  const own = num(s.rating);
  const prior = Math.max(0, Math.floor(num(s.prior) ?? 0));

  const setRow = (i: number, patch: Partial<Row>) => set({ ...s, rows: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  const games = rows.flatMap((r) => {
    const rating = num(r.rating);
    return rating !== undefined && r.result !== '' ? [{ rating, score: Number(r.result) }] : [];
  });
  const missing = rows.filter((r) => r.result !== '' && num(r.rating) === undefined).length;
  const res = rate({ rating: own, prior, prev: s.prev, dual: s.dual, floor: num(s.floor) }, games);
  const perf = performance(games);
  const normList = norms(games);
  const earned = normList.filter((x) => x.ok);

  return (
    <div className="calc">
      <div className="calc-main">
        <section className="card">
          <div className="fields">
            <Field label="your rating" hint="leave blank if you're unrated">
              <input type="text" inputMode="numeric" value={s.rating} placeholder="unrated" onChange={(e) => set({ ...s, rating: e.target.value })} />
            </Field>
            <Field label="games in event">
              <input type="text" inputMode="numeric" className="short" value={s.games} onChange={(e) => set({ ...s, games: e.target.value })} />
            </Field>
            <Field label="rated games before" hint="your total rated games before this event">
              <input type="text" inputMode="numeric" value={own === undefined ? '' : s.prior} placeholder={own === undefined ? '0' : 'e.g. 120'} disabled={own === undefined} onChange={(e) => set({ ...s, prior: e.target.value })} />
            </Field>
            <Field label="rating floor" hint="only if yours is above 100">
              <input type="text" inputMode="numeric" className="short" value={s.floor} placeholder="100" onChange={(e) => set({ ...s, floor: e.target.value })} />
            </Field>
          </div>
          {own !== undefined && (
            <div className="fields extras">
              {prior > 0 && (
                <Field label="earlier games were">
                  <select value={s.prev} onChange={(e) => set({ ...s, prev: e.target.value as PrevResults })}>
                    <option value="mixed">a mix of results</option>
                    <option value="wins">all wins</option>
                    <option value="losses">all losses</option>
                  </select>
                </Field>
              )}
              {own > 2200 && (
                <label className="check">
                  <input type="checkbox" checked={s.dual} onChange={(e) => set({ ...s, dual: e.target.checked })} />
                  dual-rated event (G/30 to G/65): lower K over 2200
                </label>
              )}
            </div>
          )}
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
                  <th>result</th>
                  <th className="right grow">win expectancy</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const opp = num(r.rating);
                  const we = own !== undefined && opp !== undefined ? winExp(own, opp) : undefined;
                  return (
                    <tr key={i}>
                      <td className="idx">{i + 1}</td>
                      <td>
                        <input type="text" inputMode="numeric" value={r.rating} aria-label={`game ${i + 1} opponent rating`} onChange={(e) => setRow(i, { rating: e.target.value })} />
                      </td>
                      <td>
                        <ResultSelect value={r.result} label={`game ${i + 1} result`} onChange={(result) => setRow(i, { result })} />
                      </td>
                      <td className="right num-cell">{we === undefined ? '' : we.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {missing > 0 && <p className="muted table-note">{missing} game{missing > 1 ? 's have' : ' has'} a result but no opponent rating; left out. for an unrated opponent, enter the rating they come out of the event with.</p>}
        </section>
      </div>

      <aside className="summary">
        <h3>{own === undefined ? 'first rating' : 'rating change'}</h3>
        <div className={`big ${signClass(res?.change)}`}>{!res ? '–' : res.change === undefined ? fmtNum(res.rating) : fmtSigned(res.change)}</div>
        <p className="muted">
          {!res
            ? 'enter opponent ratings and results'
            : own === undefined
              ? 'provisional, from the special formula'
              : `${fmtNum(own)} → ${fmtNum(res.rating)}${res.floored ? ' (at your floor)' : ''}${res.capped ? ' (capped at 2700)' : ''}`}
        </p>
        <ul className="stats">
          <Stat label="score" value={res ? `${fmtScore(res.score)} / ${res.m}` : '–'} />
          <Stat
            label="formula"
            value={res ? res.formula : '–'}
            sub={res && (res.formula === 'special' ? (own === undefined ? 'unrated' : prior <= 8 ? `${prior} earlier games (8 or fewer)` : `all earlier games ${s.prev}`) : `${prior} earlier games`)}
          />
          <Stat label="effective games" value={res ? res.nEff.toFixed(1) : '–'} sub={res && own !== undefined && res.nEff < prior ? `N′, capped from ${prior} at this rating` : undefined} />
          {res?.formula === 'standard' && (
            <>
              <Stat label="K" value={res.k!.toFixed(2)} sub={s.dual && own! > 2200 ? 'dual-rated' : `800 / (${res.nEff.toFixed(1)} + ${res.m})`} />
              <Stat label="expected" value={res.expected!.toFixed(2)} />
              <Stat label="bonus" value={res.bonus! > 0 ? `+${res.bonus!.toFixed(1)}` : '0'} sub={res.m < 3 ? 'none under 3 games' : `beyond B√m′ = ${(BONUS_B * Math.sqrt(Math.max(res.m, 4))).toFixed(1)}`} />
            </>
          )}
          <Stat label="performance" value={perf === null ? '–' : fmtNum(perf)} sub={perf !== null ? 'by the provisional formula' : undefined} />
        </ul>

        <h3 className="norms-head">norms</h3>
        {games.length < 4 ? (
          <p className="muted">norms need at least 4 games.</p>
        ) : (
          <ul className="norms uscf">
            {normList.map((x) => (
              <li key={x.level} className={x.ok ? 'ok' : ''} title={x.note}>
                <div className="norm-row">
                  <span className="norm-name">{x.level}</span>
                  <span className="norm-state">{x.title}</span>
                  <span className={`norm-rp ${x.ok ? 'up' : ''}`}>{x.ok ? '✓' : ''} {fmtSigned(x.margin - 1, 1)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="muted">
          {earned.length ? `norm${earned.length > 1 ? 's' : ''} at ${earned.map((x) => x.level).join(', ')}. ` : ''}
          the number is how far past the line you are (score − credit − 1; it must be above 0). US Chess uses opponents’ post-event ratings for norms. five norms make a title.
        </p>
      </aside>
    </div>
  );
}
