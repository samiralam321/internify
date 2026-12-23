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
  stage: Stage;
  at: string;
}
type Items = Record<string, Tracked>;

const store = createStore<Items>('internify:tracker', {}, (v): v is Items =>
  typeof v === 'object' && v !== null && !Array.isArray(v) &&
  Object.values(v).every((t) => typeof t?.id === 'string' && typeof t?.title === 'string' && /^https?:/.test(t?.url) && STAGES.includes(t?.stage) && (!t.logo || /^\/(logos|api\/logo)\b/.test(t.logo))));

export const useTracker = store.use;

export function track(item: Omit<Tracked, 'stage' | 'at'>, stage: Stage) {
  store.set({ ...store.get(), [item.id]: { ...item, stage, at: new Date().toISOString() } });
}
/** Puts an item back exactly as it was. */
export const put = (item: Tracked) => store.set({ ...store.get(), [item.id]: item });
export function untrack(id: string) {
  const { [id]: _gone, ...rest } = store.get();
  store.set(rest);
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
