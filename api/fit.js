import { currentUser, hasSecret } from '../server/auth.js';
import { database, hasDatabase } from '../server/db.js';
import { checkFit } from '../server/fit.js';
import { fitIsOn } from '../server/fitlimits.js';
import { checkPost, fail, guarded, ipOf, readBody, reply } from '../server/http.js';

/** Compares a resume with one opening. It is its own file, so a slow answer has its own time limit. */
export function POST(/** @type {Request} */ req) {
  return guarded(async () => {
    checkPost(req);
    if (!fitIsOn() || !hasDatabase() || !hasSecret()) fail(503, 'The fit check is not switched on yet.');
    const body = await readBody(req, 80_000);
    const db = await database();
    const user = (await currentUser(db, req)) ?? fail(401, 'Your sign-in has ended. Sign in again.');
    return reply(await checkFit(db, user, body, ipOf(req)));
  });
}
