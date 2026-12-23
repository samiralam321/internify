import { cookie, currentUser, endAllSessions, endSession, finishLogin, hasSecret, readCookie, startLogin } from '../server/auth.js';
import { database, hasDatabase } from '../server/db.js';
import { UserError, fail } from '../server/http.js';
import { hasMailer } from '../server/mail.js';
import * as referrals from '../server/referrals.js';

const configured = () => hasDatabase() && hasMailer() && hasSecret();

function reply(/** @type {unknown} */ body, /** @type {number} */ status = 200, /** @type {string[]} */ cookies = []) {
  const res = Response.json(body, { status, headers: { 'cache-control': 'private, no-store', vary: 'cookie' } });
  for (const c of cookies) res.headers.append('set-cookie', c);
  return res;
}

async function guarded(/** @type {() => Promise<Response>} */ run) {
  try {
    return await run();
  } catch (err) {
    if (err instanceof UserError) return reply({ error: err.message }, err.status);
    // The message only: a database error object can carry a person's details.
    console.error('app request failed:', err instanceof Error ? err.message : 'unknown');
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
    // Browsers always send Origin on posts, so this blocks forged forms.
    const origin = req.headers.get('origin');
    const host = req.headers.get('host') ?? url.host;
    const site = req.headers.get('sec-fetch-site');
    if ((origin && (!URL.canParse(origin) || new URL(origin).host !== host)) || (site && site !== 'same-origin')) fail(403, 'This request came from another site.');
    if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) fail(415, 'Send JSON.');
    if (!configured()) fail(503, 'Referrals are not switched on yet.');
    if (Number(req.headers.get('content-length') ?? 0) > 20_000) fail(413, 'That is too much text.');
    const raw = await req.text();
    if (raw.length > 20_000) fail(413, 'That is too much text.');
    let body;
    try { body = JSON.parse(raw || '{}'); } catch { return fail(400, 'Send JSON.'); }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) fail(400, 'Send JSON.');

    const db = await database();
    const op = url.searchParams.get('op') ?? '';
    // Vercel sets x-real-ip itself, so a visitor cannot choose it.
    const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';

    if (op === 'login.start') {
      const { email, challenge } = await startLogin(db, body.email, ip);
      return reply({ email }, 200, [cookie(req, 'login', challenge)]);
    }
    if (op === 'login.finish') {
      // One cookie per answer: some servers keep only the last. The used login cookie is harmless and expires.
      const { user, token } = await finishLogin(db, body.email, body.code, readCookie(req, 'login'), ip);
      referrals.forgetList();
      return reply({ email: user.email }, 200, [cookie(req, 'session', token)]);
    }
    if (op === 'logout') {
      await endSession(db, req);
      return reply({ ok: true }, 200, [cookie(req, 'session', '')]);
    }

    const user = (await currentUser(db, req)) ?? fail(401, 'Your sign-in has ended. Sign in again.');
    await referrals.allowChange(db, user);
    referrals.forgetList();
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
        referrals.forgetList();
        return reply({ ok: true }, 200, [cookie(req, 'session', '')]);
      case 'logout.all':
        await endAllSessions(db, user);
        return reply({ ok: true }, 200, [cookie(req, 'session', '')]);
      default: fail(404, 'Unknown action.');
    }
    referrals.forgetList();
    return reply({ ok: true });
  });
}
