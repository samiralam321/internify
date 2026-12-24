import { useSyncExternalStore } from 'react';

/** A small value kept in localStorage and shared by every component and tab. */
export function createStore<T>(key: string, initial: T, check: (v: unknown) => v is T) {
  const read = (): T => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return initial;
      const parsed: unknown = JSON.parse(raw);
      return check(parsed) ? parsed : initial;
    } catch {
      return initial;
    }
  };
  let value = read();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  window.addEventListener('storage', (e) => {
    if (e.key === key || e.key === null) { value = read(); emit(); }
  });
  const get = () => value;
  const set = (next: T) => {
    value = next;
    try { window.localStorage.setItem(key, JSON.stringify(next)); } catch { /* private mode: keep it in memory */ }
    emit();
  };
  const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
  return {
    get, set,
    use: () => useSyncExternalStore(subscribe, get),
    /** Follows one part of the value, so a change elsewhere does not redraw what uses it. */
    usePart: <P,>(part: (v: T) => P) => useSyncExternalStore(subscribe, () => part(value)),
  };
}
