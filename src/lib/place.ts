import { useEffect, useState } from 'react';
import { isInstalled } from './device';
import { left, navigate, settle } from './router';

/**
 * Android closes apps in the background whenever it needs the memory. Like any
 * other app, this one then opens again exactly where it was left.
 * Everything here stays on the device and is forgotten after two hours.
 */
const FRESH = 2 * 3_600_000;
const PLACE = 'internify:place';
const DRAFT = 'internify:draft:';
const TABS = ['/', '/programs', '/referrals', '/tracker'];

interface Place { url: string; y: number; layer: boolean; at: number; tabs: [string, { url: string; y: number }][] }

/** Sent when an alert was tapped, so the list is read again at once. */
export const SHOW_NEW = 'internify:shownew';

/** Where the page was scrolled to when it was left, or null when it starts new. */
let resumeAt: number | null = null;
export const resumed = () => resumeAt !== null;

const recent = (at: unknown) => typeof at === 'number' && Date.now() - at < FRESH && at <= Date.now() + 60_000;

function readPlace(box: Storage): Place | null {
  const p = JSON.parse(box.getItem(PLACE) ?? 'null') as Place | null;
  if (!p || typeof p.url !== 'string' || typeof p.y !== 'number' || !recent(p.at)) return null;
  return TABS.includes(p.url.split('?')[0]) ? p : null;
}

function savePlace() {
  const { pathname, search } = window.location;
  const place: Place = { url: pathname + search, y: Math.round(window.scrollY), layer: Boolean(window.history.state?.layer), at: Date.now(), tabs: [...left] };
  try {
    sessionStorage.setItem(PLACE, JSON.stringify(place));
    if (isInstalled()) localStorage.setItem(PLACE, JSON.stringify(place));
  } catch { /* storage is blocked: it opens at the top */ }
}

/** Runs before anything is drawn. */
export function returnToPlace() {
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePlace(); });
  window.addEventListener('pagehide', savePlace);
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(DRAFT) && !recent(JSON.parse(localStorage.getItem(key) ?? 'null')?.at)) localStorage.removeItem(key);
    const { pathname, search, hash } = window.location;
    // An alert was tapped: show the newest roles, not the old place.
    if (hash === '#new') { window.history.replaceState(null, '', pathname + search); return; }
    const here = pathname + search;
    const app = isInstalled();
    const again = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type !== 'navigate' || (document as { wasDiscarded?: boolean }).wasDiscarded;
    // A browser tab returns to its place only when the browser itself loads it again.
    const place = app ? readPlace(localStorage) : again ? readPlace(sessionStorage) : null;
    if (!place || (place.url !== here && !(app && here === '/' && !hash))) return;
    for (const [path, spot] of place.tabs ?? []) if (TABS.includes(path)) left.set(path, spot);
    if (place.url !== here) {
      // Rebuild the steps behind it too, so Back closes the open role, then goes Home, then leaves.
      const url = new URL(place.url, window.location.origin);
      const tab = url.pathname === '/' ? null : { tab: true };
      const under = new URLSearchParams(url.search);
      if (place.layer) { under.delete('role'); under.delete('item'); }
      const below = url.pathname + (under.size ? `?${under}` : '');
      // The browser never saw these steps scrolled, so each carries its own place for the first time it is returned to.
      window.history.scrollRestoration = 'manual';
      const mine = place.layer ? { ...tab, y: place.y } : tab;
      if (tab) { window.history.replaceState({ y: left.get('/')?.y ?? 0 }, '', left.get('/')?.url ?? '/'); window.history.pushState(mine, '', below); } else window.history.replaceState(mine, '', below);
      if (place.layer) window.history.pushState({ layer: true }, '', place.url);
      window.history.scrollRestoration = 'auto';
      window.addEventListener('popstate', () => {
        const { y, ...rest } = window.history.state ?? {};
        if (typeof y !== 'number') return;
        window.history.replaceState(rest, '');
        window.history.scrollRestoration = 'auto';
        requestAnimationFrame(() => settle(y));
      });
    }
    resumeAt = place.y;
  } catch { /* storage is blocked or holds something odd: start as new */ }
}

/** Scrolls there before the first picture, and keeps to it while the page fills in, unless someone starts scrolling. */
export function settleInPlace() {
  if (!resumeAt) return;
  const y = resumeAt;
  const here = window.location.href;
  const over = new AbortController();
  for (const type of ['touchstart', 'wheel', 'keydown', 'pointerdown']) window.addEventListener(type, () => over.abort(), { signal: over.signal, passive: true });
  // Fonts and the page's own code arrive after the first picture and move things a little.
  const began = performance.now();
  let ready = false;
  void document.fonts.ready.then(() => { ready = true; });
  let steady = began;
  const go = () => {
    // Back, or a tap that opened another page, ends it too.
    if (over.signal.aborted || window.location.href !== here) { over.abort(); return; }
    const now = performance.now();
    if (Math.abs(window.scrollY - y) > 1) { window.scrollTo({ top: y, behavior: 'instant' }); steady = now; }
    if (now - began < 4_000 && !(ready && now - steady > 700)) requestAnimationFrame(go); else over.abort();
  };
  go();
}

/** Opens what was tapped outside the app (an alert or an icon's shortcut) inside the app that is already open. */
function openInside(href: string, alert: boolean) {
  const url = new URL(href, window.location.origin);
  if (url.origin !== window.location.origin) return;
  const to = url.pathname + url.search;
  // The app's own icon only brings it back to the front.
  if (to === '/' && !url.hash && !alert) return;
  if (to !== window.location.pathname + window.location.search) navigate(to);
  if (to === '/') window.scrollTo(0, 0);
  if (alert) window.dispatchEvent(new Event(SHOW_NEW));
}

export function listenForOpens() {
  const queue = (window as { launchQueue?: { setConsumer: (fn: (p: { targetURL?: string }) => void) => void } }).launchQueue;
  queue?.setConsumer((p) => { if (p.targetURL) openInside(p.targetURL, false); });
  navigator.serviceWorker?.addEventListener('message', (e: MessageEvent) => {
    if (typeof e.data?.open !== 'string') return;
    e.ports[0]?.postMessage('ok');
    openInside(e.data.open, true);
  });
}

/** Like useState, but what was typed is still there when the app had to start again. */
export function useDraft<T>(name: string, empty: T) {
  const key = DRAFT + name;
  const [value, setValue] = useState<T>(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(key) ?? 'null');
      return recent(kept?.at) ? kept.value : empty;
    } catch { return empty; }
  });
  const blank = JSON.stringify(value) === JSON.stringify(empty);
  useEffect(() => {
    try { if (blank) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify({ at: Date.now(), value })); } catch { /* storage full or blocked */ }
  }, [key, value, blank]);
  return [value, setValue] as const;
}

export function forgetDrafts(start: string) {
  try { for (const key of Object.keys(localStorage)) if (key.startsWith(DRAFT + start)) localStorage.removeItem(key); } catch { /* nothing was kept */ }
}
