import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';
import { changePage } from './motion';

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => { listeners.delete(fn); window.removeEventListener('popstate', fn); };
};

/** Scrolls to where someone left off, waiting for the page to be long enough. */
export function settle(y: number, tries = 10) {
  window.scrollTo(0, y);
  if (y > 0 && tries > 0 && window.scrollY < y - 2) setTimeout(() => settle(y, tries - 1), 40);
}

/** `layer` marks something opened on top of the page, which the Back button closes; `tab` marks a tab opened from Home. */
export function navigate(to: string, { replace = false, keepScroll = false, layer = false, tab = false, y = 0 } = {}) {
  const samePath = new URL(to, window.location.href).pathname === window.location.pathname;
  const go = () => {
    window.history[replace ? 'replaceState' : 'pushState'](replace ? window.history.state : layer ? { layer } : tab ? { tab } : null, '', to);
    emit();
    if (!keepScroll && !samePath) settle(y);
  };
  if (samePath) go(); else changePage(go);
}

/** Current path and query; re-renders on navigation. */
export function useRoute() {
  const href = useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search);
  const at = href.indexOf('?');
  const path = at < 0 ? href : href.slice(0, at);
  const search = at < 0 ? '' : href.slice(at + 1);
  return { path: path.replace(/(.)\/+$/, '$1'), query: new URLSearchParams(search) };
}

/** Change some query values in place, dropping empty ones. */
export function setQuery(changes: Record<string, string | null>, { layer = false } = {}) {
  const q = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(changes)) if (v) q.set(k, v); else q.delete(k);
  const s = q.toString();
  navigate(window.location.pathname + (s ? `?${s}` : ''), { replace: !layer, keepScroll: true, layer });
}

/** Closes what `layer` opened. A shared link has nothing behind it, so there the value is just removed. */
export function closeLayer(key: string) {
  if (window.history.state?.layer) window.history.back(); else setQuery({ [key]: null });
}

/** Where each tab was left. */
export const left = new Map<string, { url: string; y: number }>();

/**
 * Bottom tabs behave as they do in an Android app: each remembers its place,
 * tapping the open one goes to the top, and Back returns to Home, then leaves.
 */
export function openTab(to: string) {
  const { pathname, search } = window.location;
  if (pathname === to) { window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
  left.set(pathname, { url: pathname + search, y: window.scrollY });
  const back = left.get(to);
  if (to === '/' && window.history.state?.tab) {
    window.addEventListener('popstate', () => settle(back?.y ?? 0), { once: true });
    window.history.back();
  } else navigate(back?.url ?? to, { tab: pathname === '/', replace: Boolean(window.history.state?.tab), y: back?.y });
}

export function Link({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={go} {...rest} />;
}
