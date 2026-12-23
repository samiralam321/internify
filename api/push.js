import { database, hasDatabase } from '../server/db.js';
import { checkPost, fail, guarded, ipOf, readBody, reply } from '../server/http.js';
import { dropSub, keys, saveReminders, saveSub, testSub } from '../server/push.js';

const configured = () => hasDatabase() && (process.env.AUTH_SECRET ?? '').length >= 24;

/** The public half of the signing key; browsers need it to sign up. */
export const GET = () => guarded(async () => reply({ key: configured() ? keys().publicKey : null }));

export function POST(/** @type {Request} */ req) {
  return guarded(async () => {
    checkPost(req);
    if (!configured()) fail(503, 'Alerts are not switched on yet.');
    const body = await readBody(req, 60_000);
    const db = await database();
    switch (new URL(req.url).searchParams.get('op')) {
      case 'save': await saveSub(db, body, ipOf(req)); break;
      case 'drop': await dropSub(db, body); break;
      case 'test': await testSub(db, body); break;
      case 'remind': await saveReminders(db, body, ipOf(req)); break;
      default: fail(404, 'Unknown action.');
    }
    return reply({ ok: true });
  });
}
