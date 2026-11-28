import { useEffect, useState } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';
const KEY = 'helm:theme';

function read(): ThemeChoice {
  try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
}

export function applyTheme(choice: ThemeChoice) {
  document.documentElement.dataset.theme = choice;
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0e1113' : '#f6f6f3');
}

/** Apply the saved theme before React renders to avoid a flash. */
export function initTheme() { applyTheme(read()); }

export function useTheme() {
  const [theme, setTheme] = useState<ThemeChoice>(read);
  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem(KEY, theme); } catch { /* storage unavailable */ }
  }, [theme]);
  const cycle = () => setTheme(t => (t === 'system' ? 'light' : t === 'light' ? 'dark' : 'system'));
  return { theme, setTheme, cycle };
}
