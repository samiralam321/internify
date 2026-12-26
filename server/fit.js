// What each opening asks for, as short facts from its page. The comparison with a
// resume happens on the student's device (shared/fit.js), so no resume comes here.
import { readJob } from '../shared/fit.js';
import { asksFee } from './about.js';
import { fail } from './http.js';
import { findRole, jobText } from './jobtext.js';
import { limit } from './limits.js';
import { mapLimit } from './links.js';

/** Raise this when `readJob` changes, and every opening is read again. */
export const RULES = 1;
const PER_ROUND = 12;
const AGAIN_DAYS = 3;
const RETRY_HOURS = 8;

/** @typedef {import('../shared/fit.js').Job} Job */

/** @param {import('./db.js').Tx} db @param {string} id @param {Job} job @param {string} text */
const keep = (db, id, job, text) => db.query(
  'insert into needs (id, job, rules, fee, tried_at) values ($1, $2, $3, $4, now()) on conflict (id) do update set job = excluded.job, fee = excluded.fee, rules = excluded.rules, tried_at = now()', [id, JSON.stringify(job), RULES, asksFee(text)]);

/** `job` is null when the page cannot be read. @param {import('./db.js').Database} db @param {string | null} id @param {string} ip @param {typeof fetch} [fetcher] */
export async function jobNeeds(db, id, ip, fetcher = fetch) {
  if (!/^[\w-]{6,64}$/.test(id ?? '')) fail(400, 'Open the role again and try once more.');
  await limit(db, `fit:${ip}`, 120, 3600);
  const { rows: [kept] } = await db.query("select job from needs where id = $1 and job is not null and rules = $2 and tried_at > now() - interval '7 days'", [id, RULES]);
  if (kept) return { job: /** @type {Job} */ (kept.job) };
  const role = await findRole(db, /** @type {string} */ (id), fetcher);
  const text = role && (await jobText(role, fetcher));
  if (!text) return { job: null };
  const job = readJob(text, role.title);
  await keep(db, /** @type {string} */ (id), job, text);
  return { job };
}

/** What every opening on the list asks for, so a device can sort the whole list by itself. @param {import('./db.js').Database} db @returns {Promise<Record<string, Job>>} */
export async function allNeeds(db) {
  const { rows } = await db.query("select id, job from needs where job is not null and rules = $1 and tried_at > now() - interval '7 days' order by tried_at desc limit 600", [RULES]);
  return Object.fromEntries(rows.map((r) => [r.id, r.job]));
}

/**
 * Reads the pages of a few openings that were not read yet, the newest first, then those read longest ago.
 * @param {import('./db.js').Database} db @param {import('./jobtext.js').Role[]} jobs In the order of the list. @param {typeof fetch} [fetcher]
 */
export async function readNeeds(db, jobs, fetcher = fetch) {
  const byId = new Map(jobs.filter((j) => j.kind !== 'challenge').map((j) => [j.id, j]));
  if (!byId.size) return 0;
  const ids = [...byId.keys()];
  await db.query('insert into needs (id) select unnest($1::text[]) on conflict do nothing', [ids]);
  // Claimed in one step, so two servers do not read the same page.
  const { rows } = await db.query(
    `with turn as (
       select id from needs where id = any($1::text[])
          and (tried_at < now() - case when job is null then make_interval(hours => $3) else make_interval(days => $4) end or ((rules <> $2 or (job is not null and fee is null)) and tried_at < now() - interval '1 hour'))
        order by tried_at > 'epoch', array_position($1::text[], id) limit ${PER_ROUND} for update skip locked)
     update needs n set tried_at = now(), rules = case when job is null then $2 else rules end from turn where n.id = turn.id returning n.id`, [ids, RULES, RETRY_HOURS, AGAIN_DAYS]);
  await mapLimit(rows, 6, async ({ id }) => {
    const role = /** @type {import('./jobtext.js').Role} */ (byId.get(id));
    // A page that does not answer today keeps what it said before.
    const text = await jobText(role, fetcher).catch(() => null);
    if (text) await keep(db, id, readJob(text, role.title), text);
  });
  return rows.length;
}
