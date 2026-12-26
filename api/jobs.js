import { waitUntil } from '@vercel/functions';
import { boardJobs, refreshBoards } from '../server/boards.js';
import { database, hasDatabase } from '../server/db.js';
import { getFeed } from '../server/feed.js';
import { readNeeds } from '../server/fit.js';
import { withLogos } from '../server/logos.js';
import { checkOpenings, closedIds } from '../server/openings.js';
import { writePlan } from '../server/plan.js';
import { announce, remind } from '../server/push.js';

const SAVE_EVERY = 10 * 60_000;
let savedAt = 0;

/** The spare copy is a bonus, so a slow database must never hold up the feed. @template T @param {Promise<T>} work @param {number} [ms] @returns {Promise<T | null>} */
const quickly = (work, ms = 2500) => {
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  return Promise.race([
    work.catch(() => null),
    new Promise((/** @type {(v: null) => void} */ done) => { timer = setTimeout(() => done(null), ms); }),
  ]).finally(() => clearTimeout(timer));
};

/** Keeps the last good list, for the day the sources are down or change their page. */
async function keepCopy(/** @type {import('../server/feed.js').Feed} */ feed) {
  if (!hasDatabase() || !feed.jobs.length || Date.now() - savedAt < SAVE_EVERY) return;
  savedAt = Date.now();
  await quickly(database().then((db) => db.query(
    'insert into feed_copy (id, body) values (1, $1) on conflict (id) do update set body = excluded.body, saved_at = now()', [JSON.stringify(feed)])));
}

/** @type {{raw: import('../server/feed.js').Feed, ready: Promise<import('../server/feed.js').Feed>} | null} */
let dressed = null;

/** Adds logos and sends alerts, once for each reading of the sources. @param {import('../server/feed.js').Feed} raw */
function dress(raw) {
  if (dressed?.raw !== raw) {
    const ready = (async () => {
      const db = hasDatabase() ? await quickly(database()) : null;
      const gone = (db && (await quickly(closedIds(db, raw.jobs.map((j) => j.id))))) || new Set();
      const open = raw.jobs.filter((j) => !gone.has(j.id));
      const jobs = (db && (await quickly(withLogos(open, db, fetch, { later: (work) => waitUntil(work) }), 6000))) || (await withLogos(open, null));
      const feed = { ...raw, jobs };
      // Nobody waits for these: the list is answered first.
      waitUntil((async () => {
        await keepCopy(feed);
        // A preview shares the database, and must not use up or send the real alerts.
        if (db && (process.env.VERCEL_ENV ?? 'production') === 'production') {
          // A new role is read first, so its alert can say how well it fits.
          await Promise.all([quickly(readNeeds(db, open), 12_000), quickly(remind(db), 15_000)]);
          await quickly(announce(db, open), 15_000);
        }
        // Then the slower checks, for the next visitors.
        if (db) await Promise.all([quickly(checkOpenings(db, raw.jobs), 20_000), quickly(refreshBoards(db), 22_000), (process.env.VERCEL_ENV ?? 'production') === 'production' ? quickly(writePlan(db, open), 24_000) : null]);
      })());
      return feed;
    })();
    dressed = { raw, ready };
  }
  return dressed.ready;
}

/** Roles from employers' own lists, as last read. */
const more = async () => (hasDatabase() ? (await quickly(database().then((db) => boardJobs(db)))) ?? [] : []);

async function lastCopy() {
  if (!hasDatabase()) return null;
  const found = await quickly(database().then((db) => db.query("select body from feed_copy where id = 1 and saved_at > now() - interval '7 days'")));
  /** @type {import('../server/feed.js').Feed | undefined} */
  const feed = found?.rows[0]?.body;
  if (!feed) return null;
  const now = new Date().toISOString();
  return { ...feed, jobs: feed.jobs.filter((j) => !j.deadline || j.deadline > now) };
}

// Vercel's CDN keeps the answer for 45 seconds, then refreshes it in the
// background, so any number of visitors costs about one read a minute.
const answer = (/** @type {unknown} */ feed) => Response.json(feed, {
  headers: { 'cache-control': 'public, max-age=0, s-maxage=45, stale-while-revalidate=86400' },
});

/** `?check=1` reads the sources and sends alerts like any visit, with a short answer for the timer that calls it. */
export async function GET(/** @type {Request | undefined} */ req = undefined) {
  const short = req !== undefined && new URL(req.url, 'http://localhost').searchParams.has('check');
  try {
    const feed = await dress(await getFeed({ more }));
    if (short) return Response.json({ ok: true, roles: feed.jobs.length }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=45' } });
    return answer(feed);
  } catch (err) {
    console.error('feed failed:', err instanceof Error ? err.message : 'unknown');
    const copy = short ? null : await lastCopy();
    if (copy) return answer(copy);
    return Response.json(
      { error: 'The live feed could not be read just now.' },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    );
  }
}
