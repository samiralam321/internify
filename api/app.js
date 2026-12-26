import { decideRole, flaggedRoles } from '../server/about.js';
import { aiIsOn } from '../server/ai.js';
import { cookie, currentUser, endAllSessions, endSession, finishLogin, hasSecret, readCookie, startLogin } from '../server/auth.js';
import { database, hasDatabase } from '../server/db.js';
import { checkPost, fail, guarded, ipOf, readBody, reply } from '../server/http.js';
import { hasMailer } from '../server/mail.js';
import * as referrals from '../server/referrals.js';
import { dropTracker, hasBackup, syncTracker } from '../server/tracker.js';

const configured = () => hasDatabase() && hasMailer() && hasSecret();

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
    if (op === 'review') { const admin = user ?? fail(401, 'Sign in first.'); return reply({ queue: await referrals.reviewQueue(db, admin), roles: await flaggedRoles(db, admin) }); }
    const [referrers, me] = await Promise.all([referrals.listReferrers(db), user ? Promise.all([referrals.getMe(db, user), hasBackup(db, user)]).then(([mine, backup]) => ({ ...mine, backup })) : null]);
    return reply({ enabled: true, ai: aiIsOn(), referrers, me });
  });
}

export function POST(/** @type {Request} */ req) {
  return guarded(async () => {
    const url = new URL(req.url);
    checkPost(req);
    if (!configured()) fail(503, 'Referrals are not switched on yet.');
    const op = url.searchParams.get('op') ?? '';
    const body = await readBody(req, op === 'tracker.sync' ? 400_000 : undefined);

    const db = await database();
    const ip = ipOf(req);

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
    // It has its own limit, and changes nothing that others see.
    if (op === 'tracker.sync') return reply(await syncTracker(db, user, body));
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
      case 'role.decide': await decideRole(db, user, body); break;
      case 'tracker.off': await dropTracker(db, user); break;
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
