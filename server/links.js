// Follows known link shorteners so people can see where "Apply" really goes.
// Only the listed hosts are ever contacted; the destination itself is not fetched.
const SHORTENERS = new Set(['tinyurl.com', 'bit.ly', 'lnkd.in', 'cutt.ly', 'rebrand.ly', 'is.gd', 't.ly', 'shorturl.at', 'rb.gy', 'goo.gl', 'forms.gle']);
const MAX_CACHE = 500;
/** @type {Map<string, string>} */
const cache = new Map();

const isShort = (/** @type {string} */ href) => SHORTENERS.has(new URL(href).hostname.replace(/^www\./, ''));

/** @param {string} href @param {typeof fetch} [fetcher] */
export async function resolveLink(href, fetcher = fetch) {
  if (!isShort(href)) return href;
  const hit = cache.get(href);
  if (hit) return hit;
  let current = href;
  try {
    for (let hop = 0; hop < 3 && isShort(current); hop += 1) {
      const res = await fetcher(current, { redirect: 'manual', signal: AbortSignal.timeout(3500) });
      const next = res.headers.get('location');
      await res.body?.cancel();
      if (!next) break;
      const url = new URL(next, current);
      if (url.protocol !== 'https:' && url.protocol !== 'http:') break;
      current = url.href;
    }
  } catch {
    return href; // the short link still works for the visitor
  }
  if (current !== href) {
    if (cache.size >= MAX_CACHE) cache.delete(/** @type {string} */ (cache.keys().next().value));
    cache.set(href, current);
  }
  return current;
}

/** @template T,R @param {T[]} items @param {number} limit @param {(x: T) => Promise<R>} fn */
export async function mapLimit(items, limit, fn) {
  /** @type {R[]} */
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const at = i; i += 1; out[at] = await fn(items[at]); }
  }));
  return out;
}
