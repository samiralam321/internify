import { createHash } from 'node:crypto';
import { mapLimit, resolveLink } from './links.js';
import { curate, extractPosts, labelDestination, linkKey, parsePost } from './posts.js';

/** Add a channel here (or in FEED_SOURCES) and its posts join the feed. */
const DEFAULT_CHANNELS = 'source_one,source_two,source_three';
const PAGES_PER_CHANNEL = 3;
const MAX_AGE_DAYS = 45;
const FRESH_MS = 45_000;
const HISTORY_MS = 10 * 60_000;

/** @typedef {import('./posts.js').Job} Job */
/** What visitors receive. It never says which channel a role came from. @typedef {Omit<Job, 'channel' | 'postUrl'>} PublicJob */
/** @typedef {{fetchedAt: string, sources: {ok: boolean, latestPostAt: string | null, roles: number}[], jobs: PublicJob[]}} Feed */

/** @type {{at: number, feed: Feed} | null} */
let memory = null;
/** @type {Promise<Feed> | null} */
let running = null;
let failedAt = -Infinity;
/** @type {Map<string, {at: number, posts: Map<number, Awaited<ReturnType<typeof fetchPage>>[number]>}>} */
const history = new Map();

export const channels = () =>
  (process.env.FEED_SOURCES || DEFAULT_CHANNELS).split(',').map((c) => c.trim().replace(/^@/, '')).filter((c) => /^\w{4,32}$/.test(c)).slice(0, 8);

async function fetchPage(/** @type {string} */ channel, /** @type {number | null} */ before, /** @type {typeof fetch} */ fetcher) {
  const url = `https://posts.example/s/${channel}${before ? `?before=${before}` : ''}`;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const res = await fetcher(url, { headers: { 'accept-language': 'en' }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(`Source answered ${res.status}`);
      return extractPosts(await res.text());
    } catch (err) {
      if (attempt >= 1) throw err;
    }
  }
}

async function readChannel(/** @type {string} */ channel, /** @type {number} */ now, /** @type {typeof fetch} */ fetcher) {
  // New posts are always on the first page. Older pages change rarely, so they
  // are read every ten minutes, which lets the first page be read often.
  const old = history.get(channel);
  if (old && now - old.at < HISTORY_MS && now >= old.at) {
    for (const p of await fetchPage(channel, null, fetcher)) old.posts.set(p.messageId, p);
    return [...old.posts.values()];
  }
  /** @type {Awaited<ReturnType<typeof fetchPage>>} */
  const posts = [];
  let before = null;
  let whole = true;
  for (let page = 0; page < PAGES_PER_CHANNEL; page += 1) {
    let batch;
    try {
      batch = await fetchPage(channel, before, fetcher);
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
  if (whole && posts.length) history.set(channel, { at: now, posts: new Map(posts.map((p) => [p.messageId, p])) });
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
 * Remove every trace of the source channel. Returns null when a role cannot be
 * shown without naming one, such as a link to the channel owner's own post.
 * @param {Job} job @param {string[]} names @returns {PublicJob | null}
 */
export function anonymous(job, names) {
  const { channel: _channel, postUrl: _postUrl, ...rest } = job;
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
 * @param {{now?: number, fetcher?: typeof fetch, force?: boolean}} [opts]
 * @returns {Promise<Feed>}
 */
export async function getFeed({ now = Date.now(), fetcher = fetch, force = false } = {}) {
  if (!force && memory && now - memory.at < FRESH_MS) return memory.feed;
  // Visitors who arrive together share one read, and a failure is not retried in a rush.
  if (!running && now - failedAt < 15_000) {
    if (memory) return memory.feed;
    throw new Error('The channels could not be read a moment ago');
  }
  running ??= readFeed(now, fetcher).catch((err) => { failedAt = now; throw err; }).finally(() => { running = null; });
  return running;
}

/** @returns {Promise<Feed>} */
async function readFeed(/** @type {number} */ now, /** @type {typeof fetch} */ fetcher) {
  const names = channels();
  const settled = await Promise.allSettled(names.map((c) => readChannel(c, now, fetcher)));
  /** @type {import('./posts.js').Job[]} */
  const found = [];
  const sources = settled.map((r) => {
    if (r.status === 'rejected' || !r.value.length) return { ok: false, latestPostAt: null, roles: 0 };
    const jobs = r.value.flatMap((p) => parsePost(p));
    found.push(...jobs);
    return { ok: true, latestPostAt: r.value.map((p) => p.postedAt).sort().at(-1) ?? null, roles: jobs.length };
  });
  if (!sources.some((s) => s.ok)) {
    failedAt = now;
    if (memory) return memory.feed; // carries its own older fetchedAt
    throw new Error('No Source channel could be read');
  }
  const first = curate(found, { now, maxAgeDays: MAX_AGE_DAYS });
  const labelled = await mapLimit(first, 12, async (job) => ({ ...job, ...labelDestination(job, await resolveLink(job.applyUrl, fetcher)) }));
  // Two different short links can lead to one opening, so curate again.
  const jobs = curate(labelled, { now, maxAgeDays: MAX_AGE_DAYS }).map((j) => anonymous(j, names)).filter((j) => j !== null);
  const feed = { fetchedAt: new Date(now).toISOString(), sources, jobs };
  memory = { at: now, feed };
  return feed;
}

export function resetFeedMemory() { memory = null; running = null; failedAt = -Infinity; history.clear(); }
