import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SHOW_NEW, resumed } from './place';
import type { Feed, Me, Referrer } from '../types/live';

/** Told when the server says the sign-in has ended, so the page stops showing the old account. */
let onSignedOut: (() => void) | null = null;

async function readJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (res.status === 401) onSignedOut?.();
  if (!res.ok || body === null) throw new Error(body?.error ?? 'We could not reach Internify. Check your connection and try again.');
  return body as T;
}

const offline = (err: unknown): never => {
  throw err instanceof TypeError ? new Error(navigator.onLine ? 'We could not reach Internify. Check your connection and try again.' : 'You are offline.') : err;
};

export const getJson = <T,>(url: string) => fetch(url).then((r) => readJson<T>(r), offline);

export const act = <T = { ok: true }>(op: string, body: object = {}) => post<T>(`/api/app?op=${op}`, body);

export const post = <T = { ok: true }>(url: string, body: object = {}) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => readJson<T>(r), offline);

export const message = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');

/* ------------------------------------------------------------------ live feed */

export const CACHE = 'internify:feed';
const POLL = 45_000;
/** A tab in the background still counts new roles, but slowly. */
const POLL_HIDDEN = 5 * 60_000;

function cachedFeed(): Feed | null {
  try {
    const feed = JSON.parse(localStorage.getItem(CACHE) ?? 'null') as Feed | null;
    if (!feed || !Array.isArray(feed.jobs) || !Array.isArray(feed.sources) || !(Date.now() - Date.parse(feed.fetchedAt) < 86_400_000)) return null;
    // A copy saved yesterday can hold roles that have closed since.
    const now = new Date().toISOString();
    return { ...feed, jobs: feed.jobs.filter((j) => typeof j?.id === 'string' && /^https?:/.test(j.applyUrl) && Array.isArray(j.batches) && (!j.deadline || j.deadline > now)) };
  } catch { return null; }
}

/** Roles that did not change stay the same objects, so their rows are not drawn again at every check. */
function keepSame(fresh: Feed, shown: Feed | null): Feed {
  if (!shown) return fresh;
  const old = new Map(shown.jobs.map((j) => [j.id, j]));
  const jobs = fresh.jobs.map((j) => { const was = old.get(j.id); return was && JSON.stringify(was) === JSON.stringify(j) ? was : j; });
  return { ...fresh, jobs: jobs.length === shown.jobs.length && jobs.every((j, i) => j === shown.jobs[i]) ? shown.jobs : jobs };
}

/** The list is asked for before the page is drawn, together with the copy index.html already started to load. */
let early: Promise<Feed> | null = getJson<Feed>('/api/jobs');
early.catch(() => { /* reported by the page's own first load */ });
let first = cachedFeed();

/** Waits a moment for the first list when none was saved, so it can be part of the first picture. */
export async function firstFeed(ms = 100) {
  if (!first && early) first = await Promise.race([early, new Promise<null>((done) => { setTimeout(() => done(null), ms); })]).catch(() => null);
}

export interface FeedState {
  feed: Feed | null;
  error: string | null;
  /** Roles that arrived after the page was opened and are waiting to be shown. */
  waiting: number;
  showWaiting: () => void;
  refresh: () => Promise<void>;
  refreshing: boolean;
}

function useFeedSource(): FeedState {
  const [feed, setFeed] = useState<Feed | null>(() => first);
  const [next, setNext] = useState<Feed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const shown = useRef<Feed | null>(feed);
  const checkedAt = useRef(0);
  const busy = useRef(false);
  const hurried = useRef(0);
  /** An alert was tapped: its roles are shown as soon as they arrive. */
  const showNow = useRef(false);

  const load = useCallback(async (hold: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);
    try {
      const asked = early ?? getJson<Feed>('/api/jobs');
      early = null;
      const answer = await asked;
      checkedAt.current = Date.now();
      setError(null);
      try { localStorage.setItem(CACHE, JSON.stringify(answer)); } catch { /* storage full or blocked */ }
      const fresh = keepSame(answer, shown.current);
      const known = new Set(shown.current?.jobs.map((j) => j.id));
      // Never move the list under someone who is reading it.
      if (hold && !showNow.current && shown.current && fresh.jobs.some((j) => !known.has(j.id))) setNext(fresh);
      else { shown.current = fresh; setFeed(fresh); setNext(null); }
      showNow.current = false;
      // The CDN may hand out an older copy while it fetches a new one.
      // Look again soon, but only twice, so a long outage is not met with a rush of requests.
      if (Date.now() - Date.parse(fresh.fetchedAt) <= 100_000) hurried.current = 0;
      else if (hurried.current < 2) { hurried.current += 1; checkedAt.current = Date.now() - POLL + 6_000; }
    } catch (err) {
      setError(message(err));
      checkedAt.current = Date.now() - POLL + 30_000;
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Someone returning to their place keeps the list they were reading; new roles wait behind the button.
    void load(resumed());
    const tick = () => { if (navigator.onLine && Date.now() - checkedAt.current >= (document.hidden ? POLL_HIDDEN : POLL)) void load(true); };
    const back = () => { checkedAt.current = 0; tick(); };
    const alerted = () => { showNow.current = true; void load(false); };
    const timer = setInterval(tick, 3_000);
    window.addEventListener(SHOW_NEW, alerted);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', back);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('online', back); window.removeEventListener(SHOW_NEW, alerted); };
  }, [load]);

  const showWaiting = useCallback(() => {
    if (next) { shown.current = next; setFeed(next); setNext(null); }
  }, [next]);

  const waiting = useMemo(() => {
    const known = new Set(feed?.jobs.map((j) => j.id));
    return next ? next.jobs.filter((j) => !known.has(j.id)).length : 0;
  }, [next, feed]);

  return { feed, error, waiting, showWaiting, refresh: () => load(false), refreshing };
}

/* ------------------------------------------------------------------ referrals */

export interface ReferralState {
  /** null until the first answer arrives. */
  enabled: boolean | null;
  /** Whether the AI fit check is switched on. */
  ai?: boolean;
  referrers: Referrer[];
  me: Me | null;
  error: string | null;
  reload: () => Promise<Me | null>;
}

function useReferralSource(): ReferralState {
  const [state, setState] = useState<{ enabled: boolean | null; ai?: boolean; referrers: Referrer[]; me: Me | null }>({ enabled: null, referrers: [], me: null });
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      const next = await getJson<{ enabled: boolean; ai?: boolean; referrers: Referrer[]; me: Me | null }>('/api/app');
      setState(next);
      setError(null);
      return next.me;
    } catch (err) {
      setError(message(err));
      return null;
    }
  }, []);
  useEffect(() => {
    void reload();
    onSignedOut = () => void reload();
    return () => { onSignedOut = null; };
  }, [reload]);
  return { ...state, error, reload };
}

const FeedContext = createContext<FeedState | null>(null);
const ReferralContext = createContext<ReferralState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const feed = useFeedSource();
  const referrals = useReferralSource();
  return <FeedContext.Provider value={feed}><ReferralContext.Provider value={referrals}>{children}</ReferralContext.Provider></FeedContext.Provider>;
}

export function useFeed() {
  const v = useContext(FeedContext);
  if (!v) throw new Error('DataProvider is missing');
  return v;
}
export function useReferrals() {
  const v = useContext(ReferralContext);
  if (!v) throw new Error('DataProvider is missing');
  return v;
}

/** Runs one action at a time and keeps its error next to the button that caused it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try { await fn(); return true; } catch (err) { setError(message(err)); return false; } finally { setBusy(false); }
  }, []);
  return { busy, error, run, setError };
}
