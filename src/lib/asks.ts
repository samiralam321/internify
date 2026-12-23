import { finalYear } from './batch';
import { daysApart } from './format';
import type { Details, Target } from './message';
import { createStore } from './store';

/** Someone the student asked from their own mail or LinkedIn. Kept on this device only. */
export interface Ask extends Target {
  id: string;
  roleId: string | null;
  slug?: string | null;
  logo?: string | null;
  person: string;
  at: string;
  followedAt: string | null;
  yes: boolean;
}
export type SavedDetails = Details & { proof: string };

const isText = (v: unknown): v is string => typeof v === 'string';
const asks = createStore<Ask[]>('internify:asks', [], (v): v is Ask[] =>
  Array.isArray(v) && v.every((a) => isText(a?.id) && isText(a?.title) && isText(a?.company) && isText(a?.person) && /^https?:/.test(a?.url) && !Number.isNaN(Date.parse(a?.at)) &&
    (a.followedAt === null || !Number.isNaN(Date.parse(a.followedAt))) && (!a.logo || /^\/(logos|api\/logo)\b/.test(a.logo))));
const details = createStore<SavedDetails>('internify:me', { name: '', college: '', batch: finalYear, resume: '', proof: '' }, (v): v is SavedDetails => {
  const d = v as SavedDetails;
  return typeof v === 'object' && v !== null && [d.name, d.college, d.resume, d.proof].every(isText) && Number.isInteger(d.batch);
});

export const useAsks = asks.use;
export const useDetails = details.use;
export const saveDetails = (change: Partial<SavedDetails>) => details.set({ ...details.get(), ...change });
export const addAsk = (a: Omit<Ask, 'id' | 'at' | 'followedAt' | 'yes'>) =>
  asks.set([{ ...a, id: crypto.randomUUID(), at: new Date().toISOString(), followedAt: null, yes: false }, ...asks.get()].slice(0, 200));
export const changeAsk = (id: string, change: Partial<Ask>) => asks.set(asks.get().map((a) => (a.id === id ? { ...a, ...change } : a)));
export const removeAsk = (id: string) => asks.set(asks.get().filter((a) => a.id !== id));
export function forgetMe() {
  asks.set([]);
  details.set({ name: '', college: '', batch: finalYear, resume: '', proof: '' });
}

export const WAIT_DAYS = 7;
/** One reminder, a week after the first note. */
export const isDue = (a: Ask, now: number) => !a.yes && !a.followedAt && daysApart(a.at, now) >= WAIT_DAYS;
