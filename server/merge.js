// Joins two copies of a tracker. The page and the server both use this, so a
// phone that was offline and one that was not end up with the same list.
/**
 * `edited` is when an item last changed. `gone` remembers what was removed, so
 * an older copy on another device cannot bring it back.
 * @template {{id: string, at: string, edited?: string}} T
 * @typedef {{items: Record<string, T>, gone: Record<string, string>}} Copy
 */

const time = (/** @type {{at: string, edited?: string}} */ item) => item.edited ?? item.at;

/** The newest change to each item wins; when both are equally new, `a` does. @template {{id: string, at: string, edited?: string}} T @param {Copy<T>} a @param {Copy<T>} b @returns {Copy<T>} */
export function merge(a, b) {
  /** @type {Copy<T>} */
  const out = { items: {}, gone: {} };
  for (const id of new Set([a.items, b.items, a.gone, b.gone].flatMap((o) => Object.keys(o)))) {
    const [x, y] = [a.items[id], b.items[id]];
    const item = x && y ? (time(y) > time(x) ? y : x) : x ?? y;
    const left = [a.gone[id] ?? '', b.gone[id] ?? ''].sort()[1];
    if (item && time(item) > left) out.items[id] = item;
    else if (left) out.gone[id] = left;
  }
  return out;
}
