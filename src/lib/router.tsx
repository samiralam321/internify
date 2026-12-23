import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('popstate', fn);
  return () => { listeners.delete(fn); window.removeEventListener('popstate', fn); };
};

/** `layer` marks something opened on top of the page, which the Back button closes. */
export function navigate(to: string, { replace = false, keepScroll = false, layer = false } = {}) {
  const samePath = new URL(to, window.location.href).pathname === window.location.pathname;
  window.history[replace ? 'replaceState' : 'pushState'](replace ? window.history.state : layer ? { layer } : null, '', to);
  emit();
  if (!keepScroll && !samePath) window.scrollTo(0, 0);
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

export function Link({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return <a href={to} onClick={go} {...rest} />;
}
