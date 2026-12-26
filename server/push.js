// Alerts for new roles, and reminders from a tracker. A phone or computer signs
// up with its batch: no name, no email. Each thing is told once.
import { createECDH, createHash, hkdfSync } from 'node:crypto';
import * as webpush from 'web-push';
import { fail, text } from './http.js';
import { limit } from './limits.js';
import { siteUrl } from './mail.js';
import { mapLimit } from './links.js';
import { isSoftware } from './software.js';

const GAP_MINUTES = 10;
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
      vapidDetails: { subject: site.startsWith('https:') ? site : 'https://example.com', ...keys() }, TTL: 12 * 3600, urgency: 'high', timeout: 5000,
    });
    return res.statusCode;
  } catch (err) {
    return err instanceof webpush.WebPushError ? err.statusCode : 0;
  }
};
/** The push service was busy or out of reach, so the same message is worth another try. */
const again = (/** @type {number} */ status) => status === 0 || status === 429 || status >= 500;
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
  const endpoint = endpointOf(body.endpoint);
  // A campus shares one address, so a device that only renews does not use up the places for new ones.
  const { rows: known } = await db.query('select 1 from push_subs where id = $1', [idOf(endpoint)]);
  await limit(db, `push${known.length ? '-again' : ''}:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`, known.length ? 300 : 30, 3600);
  const { p256dh, auth } = body.keys ?? {};
  if (typeof p256dh !== 'string' || !/^[\w-]{87}=?$/.test(p256dh) || typeof auth !== 'string' || !/^[\w-]{22}(==)?$/.test(auth)) fail(400, 'This browser sent an alert address we cannot use.');
  // A page opened before this version sends one batch, or 'all'.
  const asked = body.batches ?? (body.batch === 'all' ? [] : [Number(body.batch)]);
  if (!Array.isArray(asked) || asked.length > 10 || asked.some((b) => !Number.isInteger(b) || b < 2000 || b > 2100)) fail(400, 'Choose your graduation year.');
  const batches = [...new Set(asked)].sort();
  const { rows: [{ n }] } = await db.query('select count(*)::int as n from push_subs');
  if (n >= MAX_SUBS) fail(503, 'Alerts are full right now. Try again later.');
  await db.query(
    `insert into push_subs (id, endpoint, p256dh, auth, batch, batches, software) values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do update set p256dh = excluded.p256dh, auth = excluded.auth, batch = excluded.batch, batches = excluded.batches, software = excluded.software, updated_at = now()`,
    [idOf(endpoint), endpoint, p256dh, auth, batches[0] ?? null, batches, body.software === true]);
}

/** @param {import('./db.js').Database} db @param {any} body */
export const dropSub = (db, body) => db.query('delete from push_subs where id = $1', [idOf(endpointOf(body.endpoint))]);

/** The batches a device waits for; an empty list means every batch. */
const BATCHES = "coalesce(s.batches, case when s.batch is null then '{}' else array[s.batch] end)";
const forBatches = (/** @type {number[]} */ list) => (list.length ? ` for the batch${list.length > 1 ? 'es' : ''} of ${list.join(', ').replace(/, (\d+)$/, ' and $1')}` : '');

/** Sends one message to the device that asks, at any hour, so its owner can see that alerts arrive. @param {import('./db.js').Database} db @param {any} body */
export async function testSub(db, body) {
  const id = idOf(endpointOf(body.endpoint));
  const { rows: [sub] } = await db.query(`select endpoint, p256dh, auth, software, ${BATCHES} as batches from push_subs s where id = $1`, [id]);
  if (!sub) return fail(409, 'This device is not signed up for alerts. Turn them on again.');
  await limit(db, `push-test:${id.slice(0, 24)}`, 6, 3600);
  const status = await send(sub, JSON.stringify({ title: 'Alerts are working', body: `You will hear about new ${sub.software ? 'software ' : ''}roles${forBatches(sub.batches)} here.`, url: '/', tag: 'test' }));
  if (status === 404 || status === 410) {
    await db.query('delete from push_subs where id = $1', [id]);
    fail(409, 'This device is not signed up for alerts any more. Turn them on again.');
  }
  if (status < 200 || status > 299) fail(502, 'The alert could not be sent. Try again in a minute.');
}

/** Nobody wants a job alert at 3 in the morning; roles found at night are told at 8, Indian time. */
export const isNight = (/** @type {number} */ now) => { const h = new Date(now + 5.5 * 3_600_000).getUTCHours(); return h >= 22 || h < 8; };

/** The most a message may hold is 4 KB, so only the first few roles say what they ask for. */
const MAX_MATCH = 2600;
/**
 * What the newest roles ask for, with each alert. Only the device knows the resume,
 * so the device itself works out the fit (dev/sw.js). @param {any[]} roles
 */
export function forMatch(roles) {
  const out = [];
  let size = 0;
  for (const r of roles.filter((x) => x.job?.needs?.length)) {
    const one = { id: r.id, title: r.title.slice(0, 120), company: r.company?.slice(0, 60) ?? null, pay: r.pay?.slice(0, 60) ?? null, open: r.open ?? [], job: { ...r.job, needs: r.job.needs.map((/** @type {any} */ n) => ({ any: n.any, level: n.level })) } };
    size += Buffer.byteLength(JSON.stringify(one));
    if (size > MAX_MATCH) break;
    out.push(one);
  }
  return out;
}

/** @param {any[]} roles @param {number[]} [batches] */
export function words(roles, batches = []) {
  const name = (/** @type {any} */ r) => (r.company ? `${r.title} at ${r.company}` : r.title);
  if (roles.length === 1) return { title: name(roles[0]), body: [roles[0].pay, 'Posted just now'].filter(Boolean).join(' · '), url: `/?role=${roles[0].id}` };
  const rest = roles.length - 3;
  return { title: `${roles.length} new roles${forBatches(batches)}`, body: roles.slice(0, 3).map(name).join(', ') + (rest > 0 ? ` and ${rest} more` : ''), url: '/' };
}

/** @param {any[]} rows */
function alertFor(rows) {
  const roles = forMatch(rows);
  return { ...words(rows, rows[0].batches), ...(roles.length && { roles }) };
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
    `insert into seen_roles (id, title, company, pay, batches, open_to_all, software, first_seen)
     select x.id, x.title, x.company, x.pay, coalesce(array(select jsonb_array_elements_text(x.batches)::int), '{}'), x.open, x.software, case when x.news then now() else now() - interval '100 days' end
       from jsonb_to_recordset($1::jsonb) as x(id text, title text, company text, pay text, batches jsonb, open boolean, software boolean, news boolean)
     on conflict (id) do nothing`,
    [JSON.stringify(jobs.map((j) => ({ id: j.id, title: j.title, company: j.company, pay: j.pay, batches: j.batches, open: j.openToAll, software: isSoftware(j.title), news: news(j) })))]);
  if (isNight(now)) return 0;
  // A role that names no batch may be for anyone, as the list on the site shows it too.
  // The same goes for a title that does not say what kind of role it is.
  const match = `(${BATCHES} = '{}' or r.open_to_all or r.batches = '{}' or ${BATCHES} && r.batches) and (not s.software or r.software is not false)`;
  // Marked as told in the same step that picks them, so two servers never send the same alert twice.
  const { rows: due } = await db.query(
    `with due as (
       select s.id, s.told_at from push_subs s
        where s.told_at < now() - make_interval(mins => $1)
          and exists (select 1 from seen_roles r where r.first_seen > s.told_at and ${match})
        order by s.told_at limit ${PER_ROUND} for update skip locked)
     update push_subs p set told_at = now() from due where p.id = due.id
     returning p.id, p.endpoint, p.p256dh, p.auth, due.told_at as since`, [GAP_MINUTES]);
  const gone = await mapLimit(due, 10, async (s) => {
    const { rows } = await db.query(
      `select r.id, r.title, r.company, r.pay, r.batches as open, n.job, ${BATCHES} as batches from seen_roles r left join needs n on n.id = r.id, push_subs s where s.id = $1 and r.first_seen > $2 and ${match}
        order by (s.software and r.software is true) desc, r.first_seen desc limit 50`, [s.id, s.since]);
    if (!rows.length) return null;
    const status = await send(s, JSON.stringify(alertFor(rows)));
    if (again(status)) await db.query('update push_subs set told_at = $2 where id = $1', [s.id, s.since]);
    return status === 404 || status === 410 ? s.id : null;
  });
  const ended = gone.filter((id) => id !== null);
  if (ended.length) await db.query('delete from push_subs where id = any($1::text[])', [ended]);
  return due.length;
}

/* ------------------------------------------------------------------ reminders */

const MAX_REMINDERS = 120;
const KINDS = ['closes-tomorrow', 'closes-today', 'follow-up', 'interview-tomorrow', 'interview-today'];

/**
 * Replaces the reminders of one device. The page works out the times, and the
 * words are ours, so a sign-up can only ever send itself these few messages.
 * @param {import('./db.js').Database} db @param {any} body @param {string} ip
 */
export async function saveReminders(db, body, ip) {
  await limit(db, `remind:${createHash('sha256').update(ip).digest('hex').slice(0, 24)}`, 300, 3600);
  const id = idOf(endpointOf(body.endpoint));
  if (!Array.isArray(body.list) || body.list.length > MAX_REMINDERS) fail(400, 'Send a list of reminders.');
  const from = Date.now() - 40 * 86_400_000;
  const to = Date.now() + 400 * 86_400_000;
  const when = (/** @type {unknown} */ v) => {
    const t = typeof v === 'string' ? Date.parse(v) : NaN;
    return t > from && t < to ? new Date(t).toISOString() : fail(400, 'A reminder has no usable date.');
  };
  const list = body.list.map((/** @type {any} */ r) => {
    if (typeof r?.id !== 'string' || !/^[a-z0-9][\w-]{0,79}$/i.test(r.id) || !KINDS.includes(r.kind)) return fail(400, 'A reminder is not complete.');
    return { item_id: r.id, kind: r.kind, title: text(r.title, 'Role', { max: 200 }), company: text(r.company, 'Company', { min: 0, max: 120 }), due: when(r.due), send_at: when(r.at), until: when(r.until) };
  });
  await db.transaction(async (tx) => {
    const { rows } = await tx.query('select 1 from push_subs where id = $1 for update', [id]);
    if (!rows.length) fail(409, 'Turn alerts on again to get reminders.');
    await tx.query('delete from reminders where sub_id = $1 and not (item_id || $2 || kind) = any($3::text[])', [id, ' ', list.map((/** @type {any} */ r) => `${r.item_id} ${r.kind}`)]);
    // One already sent stays sent, unless its date has moved.
    await tx.query(
      `insert into reminders (sub_id, item_id, kind, title, company, due, send_at, until)
       select distinct on (x.item_id, x.kind) $1, x.item_id, x.kind, x.title, x.company, x.due, x.send_at, x.until
         from jsonb_to_recordset($2::jsonb) as x(item_id text, kind text, title text, company text, due timestamptz, send_at timestamptz, until timestamptz)
       on conflict (sub_id, item_id, kind) do update set title = excluded.title, company = excluded.company, due = excluded.due, send_at = excluded.send_at, until = excluded.until,
         sent_at = case when reminders.send_at = excluded.send_at then reminders.sent_at end`, [id, JSON.stringify(list)]);
  });
}

const clock = (/** @type {string | Date} */ t) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

/** @param {{item_id: string, kind: string, title: string, company: string, due: string | Date}[]} list */
export function reminderWords(list) {
  const said = list.map((r) => {
    const name = r.company ? `${r.title} at ${r.company}` : r.title;
    const day = r.kind.endsWith('tomorrow') ? 'tomorrow' : 'today';
    if (r.kind.startsWith('closes')) return { title: `Closes ${day}: ${r.title}`, body: r.company ? `You saved this role at ${r.company}. Apply before it goes.` : 'You saved this role. Apply before it goes.', short: `${name} closes ${day}` };
    if (r.kind.startsWith('interview')) return { title: `Interview ${day} at ${clock(r.due)}`, body: name, short: `interview for ${name} ${day}` };
    return { title: `Time to follow up: ${r.title}`, body: `You applied${r.company ? ` to ${r.company}` : ''} two weeks ago. A short, polite message can help.`, short: `follow up on ${name}` };
  });
  if (said.length === 1) return { title: said[0].title, body: said[0].body, url: `/tracker?item=${list[0].item_id}`, tag: 'tracker' };
  const body = said.slice(0, 3).map((s) => s.short).join(', ') + (said.length > 3 ? ` and ${said.length - 3} more` : '');
  return { title: `${said.length} things in your tracker`, body: body[0].toUpperCase() + body.slice(1), url: '/tracker', tag: 'tracker' };
}

/** Sends the reminders whose time has come, one message per device. @param {import('./db.js').Database} db @param {number} [now] */
export async function remind(db, now = Date.now()) {
  if (isNight(now)) return 0;
  const at = new Date(now).toISOString();
  // Marked as sent in the same step that picks them, so two servers never send the same one twice.
  const { rows } = await db.query(
    `with ready as (
       select sub_id, item_id, kind from reminders where sent_at is null and send_at <= $1 and until > $1
        order by send_at limit 500 for update skip locked)
     update reminders r set sent_at = $1 from ready, push_subs s
      where r.sub_id = ready.sub_id and r.item_id = ready.item_id and r.kind = ready.kind and s.id = r.sub_id
     returning r.sub_id, r.item_id, r.kind, r.title, r.company, r.due, s.endpoint, s.p256dh, s.auth`, [at]);
  /** @type {Map<string, any[]>} */
  const byDevice = new Map();
  for (const r of rows) byDevice.set(r.sub_id, [...(byDevice.get(r.sub_id) ?? []), r]);
  await mapLimit([...byDevice], 10, async ([id, list]) => {
    const order = (/** @type {any} */ r) => KINDS.indexOf(r.kind);
    list.sort((a, b) => order(b) - order(a));
    const status = await send(list[0], JSON.stringify(reminderWords(list)));
    if (status === 404 || status === 410) await db.query('delete from push_subs where id = $1', [id]);
    // The push service was busy: these go out with the next round.
    else if (again(status)) await db.query('update reminders set sent_at = null where sub_id = $1 and (item_id || $2 || kind) = any($3::text[])', [id, ' ', list.map((r) => `${r.item_id} ${r.kind}`)]);
  });
  return byDevice.size;
}
