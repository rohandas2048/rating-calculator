import { useEffect, useState } from 'react';
import { FideView } from './FideView.tsx';
import { UscfView } from './UscfView.tsx';

type System = 'fide' | 'uscf';
const SYSTEMS: { id: System; label: string; key: string }[] = [
  { id: 'fide', label: 'fide', key: 'f' },
  { id: 'uscf', label: 'us chess', key: 'u' },
];

function readSystem(): System {
  const hash = location.hash.slice(1);
  if (hash === 'fide' || hash === 'uscf') return hash;
  try {
    return localStorage.getItem('ratingcalc.system') === 'uscf' ? 'uscf' : 'fide';
  } catch {
    return 'fide';
  }
}

export function App() {
  const [system, setSystemState] = useState<System>(readSystem);
  const setSystem = (s: System) => {
    setSystemState(s);
    history.replaceState(null, '', `#${s}`);
    try {
      localStorage.setItem('ratingcalc.system', s);
    } catch {
      /* per-browser nicety only */
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return;
      const hit = SYSTEMS.find((x) => x.key === e.key);
      if (hit) setSystem(hit.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="app">
      <header className="top">
        <h1>rating calc</h1>
        <nav className="modes">
          {SYSTEMS.map((x) => (
            <button key={x.id} className={system === x.id ? 'active' : ''} onClick={() => setSystem(x.id)} title={`${x.label} (${x.key})`}>
              {x.label}
            </button>
          ))}
        </nav>
        <span className="save-state">{system === 'fide' ? 'standard rules from 1 march 2024' : 'regular ratings, rules of july 2025'}</span>
      </header>
      {system === 'fide' ? <FideView /> : <UscfView />}
      <p className="muted hint">
        estimates only; official ratings may differ by a point. games with no result picked aren’t counted (click a result again to clear it), so you can fill in a tournament as it goes. keys: f, u.
      </p>
    </div>
  );
}
