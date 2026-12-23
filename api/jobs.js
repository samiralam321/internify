import { database, hasDatabase } from '../server/db.js';
import { getFeed } from '../server/feed.js';

const SAVE_EVERY = 10 * 60_000;
let savedAt = 0;

/** The spare copy is a bonus, so a slow database must never hold up the feed. @template T @param {Promise<T>} work @returns {Promise<T | null>} */
const quickly = (work) => {
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  return Promise.race([
    work.catch(() => null),
    new Promise((/** @type {(v: null) => void} */ done) => { timer = setTimeout(() => done(null), 2500); }),
  ]).finally(() => clearTimeout(timer));
};

/** Keeps the last good list, for the day the sources are down or change their page. */
async function keepCopy(/** @type {import('../server/feed.js').Feed} */ feed) {
  if (!hasDatabase() || !feed.jobs.length || Date.now() - savedAt < SAVE_EVERY) return;
  savedAt = Date.now();
  await quickly(database().then((db) => db.query(
    'insert into feed_copy (id, body) values (1, $1) on conflict (id) do update set body = excluded.body, saved_at = now()', [JSON.stringify(feed)])));
}

async function lastCopy() {
  if (!hasDatabase()) return null;
  const found = await quickly(database().then((db) => db.query("select body from feed_copy where id = 1 and saved_at > now() - interval '7 days'")));
  /** @type {import('../server/feed.js').Feed | undefined} */
  const feed = found?.rows[0]?.body;
  if (!feed) return null;
  const now = new Date().toISOString();
  return { ...feed, jobs: feed.jobs.filter((j) => !j.deadline || j.deadline > now) };
}

// Vercel's CDN keeps the answer for 2 minutes, then refreshes it in the
// background, so the sources are read at most about once every 2 minutes.
const answer = (/** @type {unknown} */ feed) => Response.json(feed, {
  headers: { 'cache-control': 'public, max-age=0, s-maxage=120, stale-while-revalidate=86400' },
});

export async function GET() {
  try {
    const feed = await getFeed();
    await keepCopy(feed);
    return answer(feed);
  } catch (err) {
    console.error('feed failed:', err instanceof Error ? err.message : 'unknown');
    const copy = await lastCopy();
    if (copy) return answer(copy);
    return Response.json(
      { error: 'The live feed could not be read just now.' },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    );
  }
}
