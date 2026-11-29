import { useEffect, useState, type ReactNode } from 'react';

/** State kept in localStorage, so the page comes back the way you left it. */
export function useStored<T extends object>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? { ...initial, ...JSON.parse(s) } : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* per-browser nicety only */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

/** A number from a text field; blank or junk is undefined. Accepts ½ (e.g. "5½"). */
export function num(s: string | undefined): number | undefined {
  const t = (s ?? '').trim().replace('½', '.5').replace(/^\./, '0.');
  if (!t) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

export const MAX_GAMES = 30;

export function gameCount(s: string): number {
  const n = Math.floor(num(s) ?? 0);
  return Math.max(0, Math.min(MAX_GAMES, n));
}

/** Keep `rows` at length n: drop from the end, or pad with blanks (keeping what's typed past n). */
export function resize<T>(rows: T[], n: number, blank: () => T): T[] {
  return rows.length >= n ? rows.slice(0, n) : [...rows, ...Array.from({ length: n - rows.length }, blank)];
}

export type Result = '' | '1' | '0.5' | '0';

export function ResultSelect({ value, label, onChange }: { value: Result; label: string; onChange: (r: Result) => void }) {
  return (
    <select className={`result r-${value === '0.5' ? 'draw' : value === '1' ? 'win' : value === '0' ? 'loss' : 'none'}`} value={value} aria-label={label} onChange={(e) => onChange(e.target.value as Result)}>
      <option value="">–</option>
      <option value="1">1</option>
      <option value="0.5">½</option>
      <option value="0">0</option>
    </select>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field" title={hint}>
      <span>{label}</span>
      {children}
    </label>
  );
}

/** Score as chess players write it: 5½, ½, 3. */
export function fmtScore(x: number): string {
  const whole = Math.floor(x + 1e-9);
  const half = x - whole > 0.25;
  return half ? (whole ? `${whole}½` : '½') : String(whole);
}

export function fmtNum(x: number | undefined, digits = 0): string {
  if (x === undefined || !Number.isFinite(x)) return '–';
  return x.toFixed(digits);
}

export function fmtSigned(x: number | undefined, digits = 1): string {
  if (x === undefined || !Number.isFinite(x)) return '–';
  const r = Number(x.toFixed(digits));
  return r > 0 ? `+${r.toFixed(digits)}` : r < 0 ? `−${(-r).toFixed(digits)}` : (0).toFixed(digits);
}

export const signClass = (x: number | undefined) => (x === undefined || Math.abs(x) < 0.05 ? '' : x > 0 ? 'up' : 'down');

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <li>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <span className="muted">{sub}</span>}
    </li>
  );
}
