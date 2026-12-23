import { currentUser, endSession, finishLogin, hasSecret, sessionCookie, startLogin } from '../server/auth.js';
import { database, hasDatabase } from '../server/db.js';
import { UserError, fail } from '../server/http.js';
import { hasMailer } from '../server/mail.js';
import * as referrals from '../server/referrals.js';

const configured = () => hasDatabase() && hasMailer() && hasSecret();

function reply(/** @type {unknown} */ body, /** @type {number} */ status = 200, /** @type {Record<string, string>} */ headers = {}) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
}

async function guarded(/** @type {() => Promise<Response>} */ run) {
  try {
    return await run();
  } catch (err) {
    if (err instanceof UserError) return reply({ error: err.message }, err.status);
    console.error('app request failed', err);
    return reply({ error: 'Something went wrong on our side. Try again in a minute.' }, 500);
  }
}

/** Public list plus the signed-in person's own data. */
export function GET(/** @type {Request} */ req) {
  return guarded(async () => {
    const op = new URL(req.url).searchParams.get('op');
    // Without keys the rest of the site still works and says so honestly.
    if (!configured()) {
      if (op === 'review') fail(503, 'Referrals are not switched on yet.');
      return reply({ enabled: false, referrers: [], me: null });
    }
    const db = await database();
    const user = await currentUser(db, req);
    if (op === 'review') return reply({ queue: await referrals.reviewQueue(db, user ?? fail(401, 'Sign in first.')) });
    const [referrers, me] = await Promise.all([referrals.listReferrers(db), user ? referrals.getMe(db, user) : null]);
    return reply({ enabled: true, referrers, me });
  });
}

export function POST(/** @type {Request} */ req) {
  return guarded(async () => {
    const url = new URL(req.url);
    // Browsers always send Origin on cross-site posts, so this blocks forged forms.
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? url.host;
    if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) fail(403, 'This request came from another site.');
    if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) fail(415, 'Send JSON.');
    if (!configured()) fail(503, 'Referrals are not switched on yet.');
    const raw = await req.text();
    if (raw.length > 20_000) fail(413, 'That is too much text.');
    let body;
    try { body = JSON.parse(raw || '{}'); } catch { return fail(400, 'Send JSON.'); }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) fail(400, 'Send JSON.');

    const db = await database();
    const secure = url.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
    const op = url.searchParams.get('op') ?? '';

    if (op === 'login.start') {
      const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
      return reply(await startLogin(db, body.email, ip));
    }
    if (op === 'login.finish') {
      const { user, token } = await finishLogin(db, body.email, body.code);
      return reply({ email: user.email }, 200, { 'set-cookie': sessionCookie(token, secure) });
    }
    if (op === 'logout') {
      await endSession(db, req);
      return reply({ ok: true }, 200, { 'set-cookie': sessionCookie('', secure) });
    }

    const user = (await currentUser(db, req)) ?? fail(401, 'Your sign-in has ended. Sign in again.');
    switch (op) {
      case 'student.save': await referrals.saveStudent(db, user, body); break;
      case 'referrer.save': await referrals.saveReferrer(db, user, body); break;
      case 'request.create': await referrals.createRequest(db, user, body); break;
      case 'request.move': await referrals.moveRequest(db, user, body); break;
      case 'report': await referrals.reportReferrer(db, user, body); break;
      case 'watch': await referrals.setWatch(db, user, body); break;
      case 'review.decide': await referrals.reviewReferrer(db, user, body); break;
      case 'account.delete':
        await referrals.deleteAccount(db, user);
        return reply({ ok: true }, 200, { 'set-cookie': sessionCookie('', secure) });
      default: fail(404, 'Unknown action.');
    }
    return reply({ ok: true });
  });
}
