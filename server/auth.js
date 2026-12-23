// Passwordless sign-in. Receiving the code is the proof that a person controls
// the mailbox, which for a work address is also the proof of where they work.
import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { sendMail } from './mail.js';
import { fail } from './http.js';

const CODE_MINUTES = 10;
const SESSION_DAYS = 30;
const COOKIE = 'internify_session';

let devSecret = '';
export function setDevSecret(/** @type {string} */ s) { devSecret = s; }
const secret = () => process.env.AUTH_SECRET || devSecret;
export const hasSecret = () => secret().length >= 24;
const hash = (/** @type {string} */ s) => createHmac('sha256', secret()).update(s).digest('hex');

export function normaliseEmail(/** @type {unknown} */ value) {
  const email = String(value ?? '').trim().toLowerCase();
  if (email.length > 190 || !/^[a-z0-9._%+'-]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$/.test(email)) {
    fail(400, 'Enter a full email address, like name@company.com.');
  }
  return email;
}

/** @param {import('./db.js').Database} db @param {unknown} rawEmail @param {string} ip */
export async function startLogin(db, rawEmail, ip) {
  const email = normaliseEmail(rawEmail);
  const ipHash = hash(`ip:${ip}`);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const id = randomUUID();
  await db.transaction(async (tx) => {
    await tx.query('select pg_advisory_xact_lock(hashtext($1))', [`login:${email}`]);
    const { rows: [n] } = await tx.query(
      `select count(*) filter (where email = $1 and created_at > now() - interval '15 minutes')::int as mail,
              count(*) filter (where email = $1 and created_at > now() - interval '40 seconds')::int as recent,
              count(*) filter (where ip_hash = $2 and created_at > now() - interval '1 hour')::int as ip
         from login_codes where created_at > now() - interval '1 hour'`,
      [email, ipHash],
    );
    if (n.recent > 0) fail(429, 'We just sent a code. Wait 40 seconds before asking for another.');
    if (n.mail >= 4) fail(429, 'Too many codes for this address. Try again in 15 minutes.');
    if (n.ip >= 30) fail(429, 'Too many codes from this network. Try again in an hour.');
    await tx.query("delete from login_codes where created_at < now() - interval '1 day'");
    await tx.query(
      `insert into login_codes (id, email, code_hash, ip_hash, expires_at) values ($1, $2, $3, $4, now() + interval '${CODE_MINUTES} minutes')`,
      [id, email, hash(`${id}:${code}`), ipHash],
    );
  });
  try {
    await sendMail({
      to: email,
      subject: `${code} is your Internify code`,
      text: `Your Internify code is ${code}\n\nIt works once and expires in ${CODE_MINUTES} minutes. If you did not ask for it, ignore this email. Nobody from Internify will ever ask you for this code.`,
    });
  } catch (err) {
    console.error('code not sent:', err instanceof Error ? err.message : err);
    await db.query('delete from login_codes where id = $1', [id]);
    fail(502, 'We could not send the email. Check the address and try again in a minute.');
  }
  return { email };
}

/** @param {import('./db.js').Database} db @param {unknown} rawEmail @param {unknown} rawCode */
export async function finishLogin(db, rawEmail, rawCode) {
  const email = normaliseEmail(rawEmail);
  const code = String(rawCode ?? '').replace(/\D/g, '');
  if (code.length !== 6) fail(400, 'Enter the 6 digits from the email.');
  // Counting the attempt first means parallel guesses cannot share one try.
  const { rows: [row] } = await db.query(
    `update login_codes set attempts = attempts + 1
      where id = (select id from login_codes where email = $1 order by created_at desc limit 1)
        and not used and attempts < 5 and expires_at > now()
      returning id, code_hash`,
    [email],
  );
  if (!row) fail(400, 'That code has expired or was tried too many times. Ask for a new one.');
  const given = Buffer.from(hash(`${row.id}:${code}`));
  if (!timingSafeEqual(given, Buffer.from(row.code_hash))) fail(400, 'That code is not right. Check the latest email from us.');
  const { rows: used } = await db.query('update login_codes set used = true where id = $1 and not used returning id', [row.id]);
  if (!used.length) fail(400, 'That code was already used. Ask for a new one.');
  const { rows: [user] } = await db.query(
    'insert into users (id, email) values ($1, $2) on conflict (email) do update set email = excluded.email returning id, email',
    [randomUUID(), email],
  );
  // Reading mail at the work address again renews the employee check.
  await db.query('update referrers set verified_at = now() where user_id = $1', [user.id]);
  const token = randomBytes(32).toString('base64url');
  await db.query("delete from sessions where user_id = $1 and expires_at < now()", [user.id]);
  await db.query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [hash(`s:${token}`), user.id]);
  return { user, token };
}

const readToken = (/** @type {Request} */ req) =>
  (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';

/** @param {import('./db.js').Database} db @param {Request} req @returns {Promise<{id: string, email: string, admin: boolean} | null>} */
export async function currentUser(db, req) {
  const token = readToken(req);
  if (!token) return null;
  const { rows: [user] } = await db.query(
    'select u.id, u.email from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()',
    [hash(`s:${token}`)],
  );
  if (!user) return null;
  const admins = (process.env.ADMIN_EMAILS ?? '').toLowerCase().split(',').map((e) => e.trim()).filter(Boolean);
  return { ...user, admin: admins.includes(user.email) };
}

export async function endSession(/** @type {import('./db.js').Database} */ db, /** @type {Request} */ req) {
  const token = readToken(req);
  if (token) await db.query('delete from sessions where token_hash = $1', [hash(`s:${token}`)]);
}

export function sessionCookie(/** @type {string} */ token, /** @type {boolean} */ secure) {
  const age = token ? SESSION_DAYS * 86_400 : 0;
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;
}
