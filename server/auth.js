// Passwordless sign-in. Receiving the code is the proof that a person controls
// the mailbox, which for a work address is also the proof of where they work.
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { tidy } from './db.js';
import { fail } from './http.js';
import { limit } from './limits.js';
import { sendMail } from './mail.js';

const CODE_MINUTES = 10;
const SESSION_DAYS = 30;
const ADMIN_HOURS = 24;
/** Gmail stops an account at about 500 emails a day. Keep room for referral news. */
const CODES_PER_DAY = 350;

let devSecret = '';
export function setDevSecret(/** @type {string} */ s) { devSecret = s; }
const secret = () => process.env.AUTH_SECRET || devSecret;
export const hasSecret = () => secret().length >= 24;
const hash = (/** @type {string} */ s) => createHmac('sha256', secret()).update(s).digest('hex');
/** Lets a block outlive a deleted account without keeping the address. */
export const personHash = (/** @type {string} */ identity) => hash(`person:${identity}`);

export function normaliseEmail(/** @type {unknown} */ value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 190 || !/^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/.test(email)) {
    fail(400, 'Enter a full email address, like name@company.com.');
  }
  // name+1@, name+2@ ... reach one mailbox, so they would let one person be many.
  if (email.split('@')[0].includes('+')) fail(400, 'Use your address without the “+” part.');
  return email;
}

/** One mailbox, one identity. Gmail ignores dots, so r.a.v.i@ and ravi@ are one person. */
export function identityOf(/** @type {string} */ email) {
  const [name, domain] = email.split('@');
  return domain === 'gmail.com' || domain === 'googlemail.com' ? `${name.replace(/\./g, '')}@gmail.com` : email;
}

/** @param {import('./db.js').Database} db @param {unknown} rawEmail @param {string} ip */
export async function startLogin(db, rawEmail, ip) {
  const email = normaliseEmail(rawEmail);
  const identity = identityOf(email);
  const ipHash = hash(`ip:${ip}`);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const id = randomUUID();
  await tidy(db);
  await db.transaction(async (tx) => {
    await tx.query('select pg_advisory_xact_lock(hashtext($1))', [`login:${identity}`]);
    const { rows: [n] } = await tx.query(
      `select count(*) filter (where email = $1 and not used and created_at > now() - interval '40 seconds')::int as recent,
              count(*) filter (where email = $1 and created_at > now() - interval '15 minutes')::int as quarter,
              count(*) filter (where email = $1 and ip_hash = $2)::int as mine,
              count(*) filter (where email = $1)::int as day,
              count(*) filter (where ip_hash = $2 and created_at > now() - interval '1 hour')::int as ip,
              count(*) filter (where ip_hash = $2)::int as ip_day,
              count(*)::int as everyone
         from login_codes where created_at > now() - interval '1 day'`,
      [identity, ipHash],
    );
    if (n.recent > 0) fail(429, 'We just sent a code. Wait 40 seconds before asking for another.');
    if (n.quarter >= 4) fail(429, 'Too many codes for this address. Try again in 15 minutes.');
    // One network gets fewer than the daily total, so a stranger cannot use up someone's codes.
    if (n.mine >= 6 || n.day >= 10) fail(429, 'Too many codes for this address today. Try again tomorrow.');
    if (n.ip >= 30 || n.ip_day >= 100) fail(429, 'Too many codes from this network. Try again later.');
    if (n.everyone >= CODES_PER_DAY) fail(503, 'We have sent as many codes as we can today. Try again tomorrow.');
    // The email column holds the identity, so limits count mailboxes and not spellings.
    await tx.query(
      `insert into login_codes (id, email, code_hash, ip_hash, expires_at) values ($1, $2, $3, $4, now() + interval '${CODE_MINUTES} minutes')`,
      [id, identity, hash(`${id}:${code}`), ipHash],
    );
  });
  try {
    await sendMail({
      to: email,
      subject: `${code} is your Internify code`,
      text: `Your Internify code is ${code}\n\nIt works once, only in the browser where you asked for it, and expires in ${CODE_MINUTES} minutes. If you did not ask for it, ignore this email. Nobody from Internify will ever ask you for this code.`,
    });
  } catch (err) {
    console.error('code not sent:', err instanceof Error ? err.message : err);
    await db.query('delete from login_codes where id = $1', [id]);
    fail(502, 'We could not send the email. Check the address and try again in a minute.');
  }
  return { email, challenge: id };
}

/**
 * The challenge is kept in a cookie by the browser that asked for the code, so
 * nobody else can guess at it or use up the person's five tries.
 * @param {import('./db.js').Database} db @param {unknown} rawEmail @param {unknown} rawCode @param {string} challenge @param {string} ip
 */
export async function finishLogin(db, rawEmail, rawCode, challenge, ip) {
  const email = normaliseEmail(rawEmail);
  const identity = identityOf(email);
  const code = String(rawCode ?? '').replace(/\D/g, '');
  if (code.length !== 6) fail(400, 'Enter the 6 digits from the email.');
  if (!/^[0-9a-f-]{36}$/.test(challenge)) fail(400, 'Use the browser where you asked for the code, or ask for a new one here.');
  await limit(db, `finish:${hash(`ip:${ip}`)}`, 60, 900);
  // Counting the attempt first means parallel guesses cannot share one try.
  const { rows: [row] } = await db.query(
    `update login_codes set attempts = attempts + 1
      where id = $1 and email = $2 and not used and attempts < 5 and expires_at > now() returning id, code_hash`,
    [challenge, identity],
  );
  if (!row) fail(400, 'That code has expired or was tried too many times. Ask for a new one.');
  const given = Buffer.from(hash(`${row.id}:${code}`));
  if (!timingSafeEqual(given, Buffer.from(row.code_hash))) fail(400, 'That code is not right. Check the latest email from us.');
  // Using one code retires every other code for this mailbox.
  const { rows: used } = await db.query('update login_codes set used = true where email = $2 and not used and exists (select 1 from login_codes where id = $1 and not used) returning id', [row.id, identity]);
  if (!used.some((u) => u.id === row.id)) fail(400, 'That code was already used. Ask for a new one.');
  const { rows: [user] } = await db.query(
    'insert into users (id, email, identity) values ($1, $2, $3) on conflict (identity) do update set identity = excluded.identity returning id, email',
    [randomUUID(), email, identity],
  );
  // Reading mail at the work address again renews the employee check.
  await db.query('update referrers set verified_at = now() where user_id = $1', [user.id]);
  const token = randomBytes(32).toString('base64url');
  await db.query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [hash(`s:${token}`), user.id]);
  return { user, token };
}

/* ------------------------------------------------------------------ cookies */

export const isSecure = (/** @type {Request} */ req) => new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
/** Browsers only accept __Host- cookies over https and from this exact site. */
const cookieName = (/** @type {string} */ name, /** @type {boolean} */ secure) => `${secure ? '__Host-' : ''}internify_${name}`;

export function readCookie(/** @type {Request} */ req, /** @type {'session' | 'login'} */ name) {
  const key = `${cookieName(name, isSecure(req))}=`;
  return (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(key))?.slice(key.length) ?? '';
}

/** An empty value removes the cookie. */
export function cookie(/** @type {Request} */ req, /** @type {'session' | 'login'} */ name, /** @type {string} */ value) {
  const secure = isSecure(req);
  const age = !value ? 0 : name === 'session' ? SESSION_DAYS * 86_400 : CODE_MINUTES * 60;
  return `${cookieName(name, secure)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`;
}

/* ------------------------------------------------------------------ sessions */

/**
 * @typedef {{id: string, email: string, identity: string, signedInAt: Date, admin: boolean, adminFresh: boolean}} User
 * @param {import('./db.js').Database} db @param {Request} req @returns {Promise<User | null>}
 */
export async function currentUser(db, req) {
  const token = readCookie(req, 'session');
  if (!token || token.length > 100) return null;
  const { rows: [user] } = await db.query(
    `select u.id, u.email, u.identity, s.expires_at - interval '${SESSION_DAYS} days' as "signedInAt",
            s.expires_at - interval '${SESSION_DAYS} days' > now() - interval '${ADMIN_HOURS} hours' as recent
       from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`,
    [hash(`s:${token}`)],
  );
  if (!user) return null;
  const { recent, ...rest } = user;
  const admins = (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean).map(identityOf);
  const admin = admins.includes(user.identity);
  return { ...rest, admin, adminFresh: admin && recent };
}

export async function endSession(/** @type {import('./db.js').Database} */ db, /** @type {Request} */ req) {
  const token = readCookie(req, 'session');
  if (token) await db.query('delete from sessions where token_hash = $1', [hash(`s:${token}`)]);
}
export const endAllSessions = (/** @type {import('./db.js').Database} */ db, /** @type {User} */ user) => db.query('delete from sessions where user_id = $1', [user.id]);
