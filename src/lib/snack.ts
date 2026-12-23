import { useSyncExternalStore } from 'react';

export interface Snack { text: string; action?: { label: string; run: () => void } }
let now: Snack | null = null;
let timer = 0;
const listeners = new Set<() => void>();
const set = (next: Snack | null) => { now = next; listeners.forEach((fn) => fn()); };

/** A short message above the tabs, gone after a few seconds. */
export function say(text: string, action?: Snack['action']) {
  window.clearTimeout(timer);
  set({ text, action });
  timer = window.setTimeout(() => set(null), action ? 6000 : 3500);
}
export const hush = () => { window.clearTimeout(timer); set(null); };
export const useSnack = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => now);
