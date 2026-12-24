import type { Opportunity } from '../types/opportunity';
import { createStore } from './store';

export const STAGES = ['saved', 'applied', 'interview', 'offer'] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = { saved: 'Saved', applied: 'Applied', interview: 'Interview', offer: 'Offer' };

export interface Tracked {
  id: string;
  title: string;
  company: string;
  url: string;
  slug?: string | null;
  /** Always an address on this site. */
  logo?: string | null;
  /** The last day to apply, kept here because a role can leave the live list. */
  deadline?: string | null;
  stage: Stage;
  /** When it reached this stage. */
  at: string;
  /** When anything about it last changed; the newest change wins between devices. */
  edited?: string;
  /** When they were told no. The stage stays, and says how far it got. */
  ended?: string | null;
  /** The interview. */
  meet?: string | null;
}
export type Item = Omit<Tracked, 'stage' | 'at' | 'edited' | 'ended' | 'meet'>;
export type Items = Record<string, Tracked>;
/** What was removed and when, so another device does not bring it back. */
export type Gone = Record<string, string>;

const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const store = createStore<Items>('internify:tracker', {}, (v): v is Items =>
  isMap(v) && Object.values(v as Items).every((t) => typeof t?.id === 'string' && typeof t?.title === 'string' && /^https?:/.test(t?.url) && STAGES.includes(t?.stage) && (!t.logo || /^\/(logos|api\/logo)\b/.test(t.logo))));
const goneStore = createStore<Gone>('internify:tracker-gone', {}, (v): v is Gone => isMap(v) && Object.values(v).every((t) => typeof t === 'string'));

export const useTracker = store.use;
/** One role's entry, if it is kept. */
export const useKept = (id: string): Tracked | undefined => store.usePart((items) => items[id]);
export const useGone = goneStore.use;
export const copyOf = () => ({ items: store.get(), gone: goneStore.get() });
export function replaceAll({ items, gone }: { items: Items; gone: Gone }) {
  store.set(items);
  goneStore.set(gone);
}

/** Now, and always later than the change before it, even if the clock was set back. */
function stamp(id: string) {
  const last = Math.max(0, ...[store.get()[id]?.edited, goneStore.get()[id]].map((t) => (t ? Date.parse(t) || 0 : 0)));
  return new Date(Math.max(Date.now(), last + 1)).toISOString();
}

/** Writes an item exactly as given. */
export function put(item: Tracked) {
  const edited = stamp(item.id);
  const { [item.id]: _back, ...gone } = goneStore.get();
  if (_back) goneStore.set(gone);
  store.set({ ...store.get(), [item.id]: { ...item, edited } });
}
export const track = (item: Item, stage: Stage) => put({ ...store.get()[item.id], ...item, stage, at: new Date().toISOString(), ended: null });
export function untrack(id: string) {
  const when = stamp(id);
  const { [id]: _gone, ...rest } = store.get();
  goneStore.set({ ...goneStore.get(), [id]: when });
  store.set(rest);
}

/** A saved role closing, or an interview, within two days. */
export function isUrgent(t: Tracked, now: number) {
  const when = t.ended ? NaN : Date.parse((t.stage === 'saved' ? t.deadline : t.stage === 'interview' ? t.meet : null) ?? '');
  return when > now && when - now < 2 * 86_400_000;
}

/** Copies last dates from the live list, so they are still known after a role leaves it. */
export function learnDeadlines(jobs: { id: string; deadline: string | null }[]) {
  const items = store.get();
  const next = { ...items };
  for (const { id, deadline } of jobs) if (items[id] && (items[id].deadline ?? null) !== deadline) next[id] = { ...items[id], deadline, edited: stamp(id) };
  if (Object.keys(items).some((id) => items[id] !== next[id])) store.set(next);
}

/** Bring over bookmarks made on the previous version of the site, once. */
export function importOldSaves(programs: Opportunity[]) {
  const KEY = 'campus_opportunities_saved_v1';
  try {
    const ids: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(ids) || !ids.length) return;
    for (const p of programs) {
      if (ids.includes(p.id) && !store.get()[p.id]) track(asTracked(p), 'saved');
    }
    window.localStorage.removeItem(KEY);
  } catch { /* nothing readable to bring over */ }
}

export const programUrl = (p: Opportunity) => (p.isDirectApplicationConfirmed && p.officialApplicationUrl ? p.officialApplicationUrl : p.officialProgramUrl);
export const asTracked = (p: Opportunity) => ({ id: p.id, title: p.programName, company: p.company, url: programUrl(p) });
