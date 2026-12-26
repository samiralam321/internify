import { aboutRole, batchPage, flagRole, sharePage, tellReply } from '../server/about.js';
import { database, hasDatabase } from '../server/db.js';
import { checkPost, fail, guarded, ipOf, readBody, reply } from '../server/http.js';

/** What is known about one opening, the same for every visitor. `?share=` and `?batch=` give the pages behind shared links. */
export function GET(/** @type {Request} */ req) {
  return guarded(async () => {
    const asked = new URL(req.url, 'http://localhost').searchParams;
    const [share, batch] = [asked.get('share'), asked.get('batch')];
    const db = hasDatabase() ? await database().catch(() => null) : null;
    if (share !== null || batch !== null) return new Response(await (share !== null ? sharePage(db, share) : batchPage(db, batch ?? '')), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=600' } });
    if (!db) return fail(503, 'This is not available right now.');
    return Response.json(await aboutRole(db, asked.get('id')), { headers: { 'cache-control': 'public, max-age=60, s-maxage=120, stale-while-revalidate=600' } });
  });
}

/** Reports and answers from students. No account is needed. */
export function POST(/** @type {Request} */ req) {
  return guarded(async () => {
    checkPost(req);
    if (!hasDatabase()) fail(503, 'This is not available right now.');
    const body = await readBody(req, 2000);
    const db = await database();
    switch (new URL(req.url, 'http://localhost').searchParams.get('op')) {
      case 'flag': await flagRole(db, body, ipOf(req)); break;
      case 'reply': await tellReply(db, body, ipOf(req)); break;
      default: fail(404, 'Unknown action.');
    }
    return reply({ ok: true });
  });
}
