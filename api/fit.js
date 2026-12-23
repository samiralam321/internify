import { database, hasDatabase } from '../server/db.js';
import { jobNeeds } from '../server/fit.js';
import { fail, guarded, ipOf } from '../server/http.js';

/** What one opening asks for. It holds nothing about the visitor, so every visitor can share one saved answer. */
export function GET(/** @type {Request} */ req) {
  return guarded(async () => {
    if (!hasDatabase()) fail(503, 'This is not available right now.');
    const answer = await jobNeeds(await database(), new URL(req.url, 'http://localhost').searchParams.get('id'), ipOf(req));
    return Response.json(answer, { headers: { 'cache-control': `public, max-age=300, s-maxage=${answer.job ? 21_600 : 900}, stale-while-revalidate=86400` } });
  });
}
