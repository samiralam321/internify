import { useSyncExternalStore } from 'react';

/** True while a media query matches. */
export function useMedia(query: string) {
  return useSyncExternalStore((fn) => {
    const m = window.matchMedia(query);
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, () => window.matchMedia(query).matches);
}

export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** A short tap you can feel, on phones that have it. */
export const tick = () => { try { navigator.vibrate?.(8); } catch { /* not allowed here */ } };

/* ------------------------------------------------------------------ install */

interface InstallPrompt extends Event { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }
let waiting: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const set = (next: InstallPrompt | null) => { waiting = next; listeners.forEach((fn) => fn()); };

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e as InstallPrompt); });
window.addEventListener('appinstalled', () => set(null));

/** The browser's own install dialog, when it is ready to show one. */
export function useInstall(): (() => Promise<void>) | null {
  const ready = useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => waiting);
  return ready && (async () => {
    set(null); // it can be shown only once
    await ready.prompt();
  });
}

/* ------------------------------------------------------------------ browser bar colour */

/** Keeps the phone's status bar the same colour as the header. */
export function matchStatusBar() {
  const paint = () => {
    const root = document.documentElement;
    const colour = getComputedStyle(root).getPropertyValue('--band').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colour);
  };
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-hue'] });
}
