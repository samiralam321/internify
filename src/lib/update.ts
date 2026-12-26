import { useSyncExternalStore } from 'react';
import { resumed } from './place';

/** True once a newer version is saved on this device and waits for a reload. */
let ready = false;
const listeners = new Set<() => void>();
const set = (next: boolean) => { ready = next; listeners.forEach((fn) => fn()); };
export const useUpdate = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => ready);
/** Not now: the next visit opens the new version anyway. */
export const notNow = () => set(false);

const ON_RETURN = 5 * 60_000;
const WHILE_OPEN = 10 * 60_000;

/** Offline use and alerts. An app can stay open for days, so it asks for updates itself. */
export function keepUpToDate() {
  const { serviceWorker } = navigator;
  // The saved copy opens at once. When a newer version arrives in the first seconds,
  // before anything was touched, show that one; otherwise offer it and let the person choose.
  // Someone returning to where they left off is never interrupted.
  let touched = resumed();
  for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, () => { touched = true; }, { once: true, capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { touched = true; }, { once: true });
  // On the very first visit a worker also takes over, but the page is already the newest.
  let known = Boolean(serviceWorker.controller);
  serviceWorker.addEventListener('controllerchange', () => {
    if (!known) { known = true; return; }
    if (!touched && performance.now() < 20_000) window.location.reload(); else set(true);
  });
  window.addEventListener('load', () => void serviceWorker.register('/sw.js').then((reg) => {
    let asked = Date.now();
    const ask = (after: number) => {
      if (document.hidden || !navigator.onLine || Date.now() - asked < after) return;
      asked = Date.now();
      void reg.update().catch(() => { /* asked again later */ });
    };
    document.addEventListener('visibilitychange', () => ask(ON_RETURN));
    setInterval(() => ask(WHILE_OPEN), 60_000);
  }, () => { /* private windows may refuse it; the site works without */ }));
}
