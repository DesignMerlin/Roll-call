import { useSyncExternalStore } from 'react';

/**
 * Light / dark / system theme. Kept in localStorage (synchronous) so the right
 * theme is applied before the popup's first paint, with no flash.
 */
export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'rollcall-theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function read(): ThemeChoice {
  // Dev preview only: ?theme=dark|light forces a theme (used for screenshots).
  const forced = import.meta.env.DEV ? new URLSearchParams(location.search).get('theme') : null;
  if (forced === 'light' || forced === 'dark') return forced;
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

let choice: ThemeChoice = read();

export const resolvedTheme = (): 'light' | 'dark' =>
  choice === 'system' ? (media.matches ? 'dark' : 'light') : choice;

function apply() {
  document.documentElement.classList.toggle('dark', resolvedTheme() === 'dark');
  document.documentElement.style.colorScheme = resolvedTheme();
  listeners.forEach((l) => l());
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  if (next === 'system') localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, next);
  apply();
}

/** Apply now and keep following the OS while the choice is "system". */
export function initTheme() {
  apply();
  media.addEventListener('change', () => choice === 'system' && apply());
}

const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l));
let snapshot = { choice, resolved: resolvedTheme() };
const getSnapshot = () => {
  if (snapshot.choice !== choice || snapshot.resolved !== resolvedTheme()) snapshot = { choice, resolved: resolvedTheme() };
  return snapshot;
};

export function useTheme() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
