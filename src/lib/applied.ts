import type { Item } from './tracker';

const listeners = new Set<(item: Item) => void>();

export const leftToApply = (item: Item) => listeners.forEach((fn) => fn(item));
export const onApply = (fn: (item: Item) => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
