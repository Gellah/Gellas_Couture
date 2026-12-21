import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'gc_theme';
const subscribers = new Set();
const read = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

function apply(theme) {
  const root = document.documentElement;
  root.classList.add('theme-fade'); // brief colour transition, removed right after
  root.dataset.theme = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* storage unavailable: theme still changes for this visit */ }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f7f3ec' : '#0b0a09');
  subscribers.forEach((fn) => fn());
  setTimeout(() => root.classList.remove('theme-fade'), 400);
}

export function useTheme() {
  const theme = useSyncExternalStore((fn) => { subscribers.add(fn); return () => subscribers.delete(fn); }, read, () => 'dark');
  const toggle = useCallback(() => apply(read() === 'dark' ? 'light' : 'dark'), []);
  return [theme, toggle];
}
