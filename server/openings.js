// Finds out whether an opening still exists, so a closed job leaves the list
// even when nobody edits the post. Only the job's own page is asked, and only
// when it is on the company's site or its hiring system. The hiring systems'
// APIs are not used for this: they leave out open roles that are unlisted.
import { mapLimit } from './links.js';

const PER_ROUND = 12;
const AGAIN_HOURS = 3;
const CONFIRM_MINUTES = 15;

/** @typedef {{id: string, applyUrl: string, official: boolean}} Opening */

const GONE_PAGE = /error|closed|expired|not[-_]?found|not[-_]?available|no[-_]?longer|\/searchjobs\/?$/i;

/** true when closed, false when open, null when the answer proves nothing. @param {Opening} job @param {typeof fetch} [fetcher] */
export async function isClosed(job, fetcher = fetch) {
  const url = new URL(job.applyUrl);
  if (!job.official || url.protocol !== 'https:' || url.port || url.username) return null;
  try {
    const res = await fetcher(url.href, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)' }, signal: AbortSignal.timeout(8000) });
    const google = url.hostname === 'www.google.com' && res.status === 200;
    const text = google ? (await res.text()) : '';
    if (!google) await res.body?.cancel();
    if (res.status === 404 || res.status === 410) return true;
    if (res.status >= 300 && res.status < 400) {
      const to = new URL(res.headers.get('location') ?? '', url);
      return GONE_PAGE.test(to.pathname) || to.searchParams.get('error') === 'true' || null;
    }
    if (google) return /job not found/i.test(text);
    // 403 or 429 means the site does not want to say, not that the job is gone.
    return res.ok ? false : null;
  } catch { return null; }
}

/** Checks the few openings that have waited longest. @param {import('./db.js').Tx} db @param {Opening[]} jobs @param {typeof fetch} [fetcher] */
export async function checkOpenings(db, jobs, fetcher = fetch) {
  const byId = new Map(jobs.filter((j) => j.official).map((j) => [j.id, j]));
  if (!byId.size) return 0;
  await db.query('insert into openings (id) select unnest($1::text[]) on conflict do nothing', [[...byId.keys()]]);
  // Claimed in one step, so two servers do not check the same page.
  const { rows } = await db.query(
    `with turn as (
       select id from openings where id = any($1::text[])
          and checked_at < now() - case when closed = 1 then make_interval(mins => $2) else make_interval(hours => $3) end
        order by checked_at limit ${PER_ROUND} for update skip locked)
     update openings o set checked_at = now() from turn where o.id = turn.id returning o.id`, [[...byId.keys()], CONFIRM_MINUTES, AGAIN_HOURS]);
  await mapLimit(rows, 6, async ({ id }) => {
    const closed = await isClosed(/** @type {Opening} */ (byId.get(id)), fetcher);
    if (closed !== null) await db.query('update openings set closed = case when $2 then least(closed + 1, 2) else 0 end, open_at = case when $2 then open_at else now() end where id = $1', [id, closed]);
  });
  return rows.length;
}

/** Openings found closed twice in a row, because once could be a hiccup, and those an admin took off the list. @param {import('./db.js').Tx} db @param {string[]} ids @returns {Promise<Set<string>>} */
export async function closedIds(db, ids) {
  const { rows } = await db.query('select id from openings where (closed >= 2 or hidden) and id = any($1::text[])', [ids]);
  return new Set(rows.map((r) => r.id));
}
