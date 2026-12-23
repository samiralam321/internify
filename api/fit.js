import { aiFit, aiIsOn } from '../server/ai.js';
import { currentUser, hasSecret } from '../server/auth.js';
import { database, hasDatabase } from '../server/db.js';
import { jobNeeds } from '../server/fit.js';
import { checkPost, fail, guarded, ipOf, readBody, reply } from '../server/http.js';

/** What one opening asks for. It holds nothing about the visitor, so every visitor can share one saved answer. */
export function GET(/** @type {Request} */ req) {
  return guarded(async () => {
    if (!hasDatabase()) fail(503, 'This is not available right now.');
    const answer = await jobNeeds(await database(), new URL(req.url, 'http://localhost').searchParams.get('id'), ipOf(req));
    return Response.json(answer, { headers: { 'cache-control': `public, max-age=300, s-maxage=${answer.job ? 21_600 : 900}, stale-while-revalidate=86400` } });
  });
}

/** The deeper check by AI, for a signed-in student who asked for it. */
export function POST(/** @type {Request} */ req) {
  return guarded(async () => {
    checkPost(req);
    if (!aiIsOn() || !hasDatabase() || !hasSecret()) fail(503, 'The AI check is not switched on yet.');
    const body = await readBody(req, 90_000);
    const db = await database();
    const user = (await currentUser(db, req)) ?? fail(401, 'Your sign-in has ended. Sign in again.');
    return reply(await aiFit(db, user, body, ipOf(req)));
  });
}
