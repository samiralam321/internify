import { createStore } from './store';
import type { LiveRole } from '../types/live';

export type Batch = number | 'all';

const today = new Date();
/** The batch graduating at the end of this academic year (which turns over in July). */
export const finalYear = today.getFullYear() + (today.getMonth() >= 6 ? 1 : 0);
export const BATCHES = [-1, 0, 1, 2, 3].map((n) => finalYear + n);

const store = createStore<Batch>('internify:batch', finalYear, (v): v is Batch => v === 'all' || (typeof v === 'number' && v > 2000 && v < 2100));

/** Each year owns one of six colours, so a batch keeps its colour until it graduates. */
export const hueOf = (batch: Batch) => (batch === 'all' ? 'all' : String((((batch - 2025) % 6) + 6) % 6));

export function applyBatchColour(batch: Batch = store.get()) {
  document.documentElement.dataset.hue = hueOf(batch);
}
export const useBatch = store.use;
export function setBatch(batch: Batch) {
  store.set(batch);
  applyBatchColour(batch);
}

export type Fit = 'yes' | 'unknown' | 'no';
export function fit(role: Pick<LiveRole, 'batches' | 'openToAll'>, batch: Batch): Fit {
  if (batch === 'all' || role.openToAll || role.batches.includes(batch)) return 'yes';
  return role.batches.length ? 'no' : 'unknown';
}
