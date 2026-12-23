// What one opening asks for, as short facts from its page. The comparison with a
// resume happens on the student's device (shared/fit.js), so no resume comes here.
import { readJob } from '../shared/fit.js';
import { fail } from './http.js';
import { findRole, jobText } from './jobtext.js';
import { limit } from './limits.js';

/** `job` is null when the page cannot be read. @param {import('./db.js').Database} db @param {string | null} id @param {string} ip @param {typeof fetch} [fetcher] */
export async function jobNeeds(db, id, ip, fetcher = fetch) {
  if (!/^[\w-]{6,64}$/.test(id ?? '')) fail(400, 'Open the role again and try once more.');
  await limit(db, `fit:${ip}`, 120, 3600);
  const role = await findRole(db, /** @type {string} */ (id), fetcher);
  const text = role && (await jobText(role, fetcher));
  return { job: text ? readJob(text, role.title) : null };
}
