import { createHash } from 'node:crypto';
import { MAX_AGE_DAYS as LISTED_DAYS } from './boards.js';
import { mapLimit, resolveLink } from './links.js';
import { curate, extractPosts, labelDestination, linkKey, parsePost } from './posts.js';

const PAGES_PER_SOURCE = 3;
const MAX_AGE_DAYS = 45;
const FRESH_MS = 45_000;
const HISTORY_MS = 10 * 60_000;

/** @typedef {import('./posts.js').Job} Job */
/** What visitors receive. It never says where a role was found. @typedef {Omit<Job, 'source'>} PublicJob */
/** @typedef {{fetchedAt: string, sources: {ok: boolean, latestPostAt: string | null, roles: number}[], jobs: PublicJob[]}} Feed */

/** @type {{at: number, feed: Feed} | null} */
let memory = null;
/** @type {Promise<Feed> | null} */
let running = null;
let failedAt = -Infinity;
/** @type {Map<string, {at: number, posts: Map<number, Awaited<ReturnType<typeof fetchPage>>[number]>}>} */
const history = new Map();

/** Addresses of the public pages to read, from FEED_SOURCES. They are never written in the code, an answer or a log. */
export const sourcePages = () =>
  (process.env.FEED_SOURCES ?? '').split(',').map((s) => s.trim()).filter((s) => /^https:\/\/[\w.-]+(\/[\w-]+)+$/.test(s)).slice(0, 8);

async function fetchPage(/** @type {string} */ address, /** @type {number | null} */ before, /** @type {typeof fetch} */ fetcher) {
  const url = `${address}${before ? `?before=${before}` : ''}`;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await fetcher(url, { headers: { 'accept-language': 'en' }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`The page answered ${res.status}`);
      return extractPosts(await res.text());
    } catch (err) {
      if (attempt >= 1) throw err;
    }
  }
}

async function readSource(/** @type {string} */ address, /** @type {number} */ now, /** @type {typeof fetch} */ fetcher) {
  // New posts are always on the first page. Older pages change rarely, so they
  // are read every ten minutes, which lets the first page be read often.
  const old = history.get(address);
  if (old && now - old.at < HISTORY_MS && now >= old.at) {
    for (const p of await fetchPage(address, null, fetcher)) old.posts.set(p.messageId, p);
    return [...old.posts.values()];
  }
  /** @type {Awaited<ReturnType<typeof fetchPage>>} */
  const posts = [];
  let before = null;
  let whole = true;
  for (let page = 0; page < PAGES_PER_SOURCE; page += 1) {
    let batch;
    try {
      batch = await fetchPage(address, before, fetcher);
    } catch (err) {
      if (page === 0) throw err;
      whole = false;
      break; // older history is a bonus; the newest page is what matters
    }
    if (!batch.length) break;
    posts.push(...batch);
    before = Math.min(...batch.map((p) => p.messageId));
    if (now - Math.min(...batch.map((p) => Date.parse(p.postedAt))) > MAX_AGE_DAYS * 86_400_000) break;
  }
  if (whole && posts.length) history.set(address, { at: now, posts: new Map(posts.map((p) => [p.messageId, p])) });
  return posts;
}

const squash = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Share tags (utm_*) can carry the poster's name and do nothing for the applicant. */
function withoutShareTags(/** @type {string} */ href) {
  const u = new URL(href);
  const tags = [...u.searchParams.keys()].filter((k) => /^utm_/i.test(k));
  if (!tags.length) return href;
  for (const k of tags) u.searchParams.delete(k);
  return u.href;
}

/**
 * Remove every trace of where a role was found. Returns null when it cannot be
 * shown without naming that place, such as a link to its owner's own post.
 * @param {Job} job @param {string[]} names @returns {PublicJob | null}
 */
export function anonymous(job, names) {
  const { source: _source, listed: _listed, ...rest } = /** @type {Job & {listed?: boolean}} */ (job);
  const out = {
    ...rest,
    // Named after the opening, so a shared link keeps working when the job is posted again.
    id: createHash('sha256').update(linkKey(job.applyUrl)).digest('hex').slice(0, 12),
    applyUrl: withoutShareTags(job.applyUrl),
  };
  const text = squash(Object.values(out).filter((v) => typeof v === 'string').join(' '));
  return names.some((n) => text.includes(squash(n))) ? null : out;
}

/**
 * Adds roles from employers' own lists. When a post is about the same role, the
 * post stays, because it often says more (pay, batches), and gains what it lacked.
 * @param {Job[]} posts @param {Job[]} listed @param {number} now
 */
export function withListed(posts, listed, now) {
  const out = posts.map((j) => ({ ...j }));
  const same = (/** @type {Job} */ j) => `${j.companySlug} ${squash(j.title)}`;
  for (const role of listed) {
    if (now - Date.parse(role.postedAt) > LISTED_DAYS * 86_400_000 || (role.deadline && Date.parse(role.deadline) < now)) continue;
    const number = /** @type {string} */ (role.id.split('/').at(-1)?.replace(/^[^-]*-/, ''));
    const post = out.find((j) => (number.length > 6 && j.applyUrl.includes(number)) || same(j) === same(role));
    if (!post) { out.push(role); continue; }
    for (const k of /** @type {const} */ (['location', 'deadline', 'eligibility'])) post[k] ??= role[k];
    if (!post.batches.length && !post.openToAll) post.batches = role.batches;
  }
  return out.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
}

/**
 * `more` gives the roles read from employers' own lists; when it fails, the posts are still served.
 * @param {{now?: number, fetcher?: typeof fetch, force?: boolean, more?: () => Promise<Job[]>}} [opts]
 * @returns {Promise<Feed>}
 */
export async function getFeed({ now = Date.now(), fetcher = fetch, force = false, more = async () => [] } = {}) {
  if (!force && memory && now - memory.at < FRESH_MS) return memory.feed;
  // Visitors who arrive together share one read, and a failure is not retried in a rush.
  if (!running && now - failedAt < 15_000) {
    if (memory) return memory.feed;
    throw new Error('The sources could not be read a moment ago');
  }
  running ??= readFeed(now, fetcher, more).catch((err) => { failedAt = now; throw err; }).finally(() => { running = null; });
  return running;
}

/** @returns {Promise<Feed>} */
async function readFeed(/** @type {number} */ now, /** @type {typeof fetch} */ fetcher, /** @type {() => Promise<Job[]>} */ more) {
  const addresses = sourcePages();
  const names = addresses.map((a) => /** @type {string} */ (a.split('/').at(-1)));
  const [settled, listed] = await Promise.all([Promise.allSettled(addresses.map((a) => readSource(a, now, fetcher))), more().catch(() => /** @type {Job[]} */ ([]))]);
  /** @type {import('./posts.js').Job[]} */
  const found = [];
  const sources = settled.map((r) => {
    if (r.status === 'rejected' || !r.value.length) return { ok: false, latestPostAt: null, roles: 0 };
    const jobs = r.value.flatMap((p) => parsePost(p));
    found.push(...jobs);
    return { ok: true, latestPostAt: r.value.map((p) => p.postedAt).sort().at(-1) ?? null, roles: jobs.length };
  });
  // With no pages set, as on a new copy of the project, the employers' own lists are enough.
  if (sources.length && !sources.some((s) => s.ok)) {
    failedAt = now;
    if (memory) return memory.feed; // carries its own older fetchedAt
    throw new Error('No source could be read');
  }
  const first = curate(found, { now, maxAgeDays: MAX_AGE_DAYS });
  const labelled = await mapLimit(first, 12, async (job) => ({ ...job, ...labelDestination(job, await resolveLink(job.applyUrl, fetcher)) }));
  // Two different short links can lead to one opening, so curate again.
  if (listed.length) sources.push({ ok: true, latestPostAt: listed.map((j) => j.postedAt).sort().at(-1) ?? null, roles: listed.length });
  const jobs = withListed(curate(labelled, { now, maxAgeDays: MAX_AGE_DAYS }), listed, now).map((j) => anonymous(j, names)).filter((j) => j !== null);
  const feed = { fetchedAt: new Date(now).toISOString(), sources, jobs };
  memory = { at: now, feed };
  return feed;
}

export function resetFeedMemory() { memory = null; running = null; failedAt = -Infinity; history.clear(); }
