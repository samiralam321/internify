// Alerts for new roles. A phone or computer signs up with its batch and
// nothing else: no name, no email. Each role is announced once.
import { createECDH, createHash, hkdfSync } from 'node:crypto';
import * as webpush from 'web-push';
import { fail } from './http.js';
import { limit } from './limits.js';
import { siteUrl } from './mail.js';
import { mapLimit } from './links.js';

const GAP_MINUTES = 30;
const PER_ROUND = 100;
const MAX_SUBS = 20_000;
/** Only the browsers' own push services, so a sign-up cannot make this server call anything else. */
const SERVICES = /^(fcm\.googleapis\.com|(updates|push)\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

/** @typedef {{endpoint: string, p256dh: string, auth: string}} Sub */
/** @typedef {(sub: Sub, payload: string) => Promise<number>} Sender Resolves to the push service's status code. */

/** The signing key comes from AUTH_SECRET, so there is no second secret to keep. @returns {{publicKey: string, privateKey: string}} */
export function keys(secret = process.env.AUTH_SECRET ?? '') {
  const ec = createECDH('prime256v1');
  const key = Buffer.from(hkdfSync('sha256', secret, 'internify', 'web push signing key 1', 32));
  ec.setPrivateKey(key);
  return { publicKey: ec.getPublicKey('base64url'), privateKey: key.toString('base64url') };
}

/** @type {Sender} */
const overTheWeb = async (sub, payload) => {
  try {
    const site = siteUrl();
    const res = await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, {
      vapidDetails: { subject: site.startsWith('https:') ? site : 'https://example.com', ...keys() }, TTL: 12 * 3600, urgency: 'normal', timeout: 5000,
    });
    return res.statusCode;
  } catch (err) {
    return err instanceof webpush.WebPushError ? err.statusCode : 0;
  }
};
let send = overTheWeb;
export function setSender(/** @type {Sender | null} */ fn) { send = fn ?? overTheWeb; }

const idOf = (/** @type {string} */ endpoint) => createHash('sha256').update(endpoint).digest('hex');

function endpointOf(/** @type {unknown} */ value) {
  if (typeof value !== 'string' || value.length > 1000 || !URL.canParse(value)) return fail(400, 'This browser sent an alert address we cannot use.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.port || url.username || !SERVICES.test(url.hostname)) fail(400, 'This browser sent an alert address we cannot use.');
  return url.href;
}

/** @param {import('./db.js').Database} db @param {any} body @param {string} ip */
export async function saveSub(db, body, ip) {
  await limit(db, `push:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`, 30, 3600);
  const endpoint = endpointOf(body.endpoint);
  const { p256dh, auth } = body.keys ?? {};
  if (typeof p256dh !== 'string' || !/^[\w-]{87}=?$/.test(p256dh) || typeof auth !== 'string' || !/^[\w-]{22}(==)?$/.test(auth)) fail(400, 'This browser sent an alert address we cannot use.');
  const batch = body.batch === 'all' ? null : Number(body.batch);
  if (batch !== null && (!Number.isInteger(batch) || batch < 2000 || batch > 2100)) fail(400, 'Choose your graduation year.');
  const { rows: [{ n }] } = await db.query('select count(*)::int as n from push_subs');
  if (n >= MAX_SUBS) fail(503, 'Alerts are full right now. Try again later.');
  await db.query(
    `insert into push_subs (id, endpoint, p256dh, auth, batch) values ($1, $2, $3, $4, $5)
     on conflict (id) do update set p256dh = excluded.p256dh, auth = excluded.auth, batch = excluded.batch, updated_at = now()`,
    [idOf(endpoint), endpoint, p256dh, auth, batch]);
}

/** @param {import('./db.js').Database} db @param {any} body */
export const dropSub = (db, body) => db.query('delete from push_subs where id = $1', [idOf(endpointOf(body.endpoint))]);

/** Nobody wants a job alert at 3 in the morning; roles found at night are told at 8, Indian time. */
export const isNight = (/** @type {number} */ now) => { const h = new Date(now + 5.5 * 3_600_000).getUTCHours(); return h >= 22 || h < 8; };

/** @param {any[]} roles @param {number | null} batch */
export function words(roles, batch) {
  const name = (/** @type {any} */ r) => (r.company ? `${r.title} at ${r.company}` : r.title);
  if (roles.length === 1) return { title: name(roles[0]), body: [roles[0].pay, 'Posted just now'].filter(Boolean).join(' · '), url: `/?role=${roles[0].id}` };
  const rest = roles.length - 3;
  return { title: `${roles.length} new roles${batch ? ` for the batch of ${batch}` : ''}`, body: roles.slice(0, 3).map(name).join(', ') + (rest > 0 ? ` and ${rest} more` : ''), url: '/' };
}

/**
 * Remembers which roles are new and tells the people waiting for them.
 * @param {import('./db.js').Database} db @param {import('./feed.js').PublicJob[]} jobs @param {number} [now]
 */
export async function announce(db, jobs, now = Date.now()) {
  const { rows: [{ first }] } = await db.query('select not exists (select 1 from seen_roles) as first');
  // On the very first run, and for old posts that turn up late, nothing is news.
  const news = (/** @type {typeof jobs[number]} */ j) => !first && now - Date.parse(j.firstPostedAt) < 2 * 86_400_000;
  await db.query(
    `insert into seen_roles (id, title, company, pay, batches, open_to_all, first_seen)
     select x.id, x.title, x.company, x.pay, coalesce(array(select jsonb_array_elements_text(x.batches)::int), '{}'), x.open, case when x.news then now() else now() - interval '100 days' end
       from jsonb_to_recordset($1::jsonb) as x(id text, title text, company text, pay text, batches jsonb, open boolean, news boolean)
     on conflict (id) do nothing`,
    [JSON.stringify(jobs.map((j) => ({ id: j.id, title: j.title, company: j.company, pay: j.pay, batches: j.batches, open: j.openToAll, news: news(j) })))]);
  if (isNight(now)) return 0;
  const match = '(s.batch is null or r.open_to_all or s.batch = any(r.batches))';
  // Marked as told in the same step that picks them, so two servers never send the same alert twice.
  const { rows: due } = await db.query(
    `with due as (
       select s.id, s.told_at from push_subs s
        where s.told_at < now() - make_interval(mins => $1)
          and exists (select 1 from seen_roles r where r.first_seen > s.told_at and ${match})
        order by s.told_at limit ${PER_ROUND} for update skip locked)
     update push_subs p set told_at = now() from due where p.id = due.id
     returning p.id, p.endpoint, p.p256dh, p.auth, p.batch, due.told_at as since`, [GAP_MINUTES]);
  const gone = await mapLimit(due, 10, async (s) => {
    const { rows } = await db.query(
      `select r.id, r.title, r.company, r.pay from seen_roles r, (select $1::int as batch) s where r.first_seen > $2 and ${match} order by r.first_seen desc limit 50`, [s.batch, s.since]);
    if (!rows.length) return null;
    const status = await send(s, JSON.stringify(words(rows, s.batch)));
    return status === 404 || status === 410 ? s.id : null;
  });
  const ended = gone.filter((id) => id !== null);
  if (ended.length) await db.query('delete from push_subs where id = any($1::text[])', [ended]);
  return due.length;
}
