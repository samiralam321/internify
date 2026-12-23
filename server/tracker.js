// The backup of a tracker. It exists only for people who asked for it, belongs
// to one account, and is never shown to anyone else.
import { fail } from './http.js';
import { limit } from './limits.js';
import { merge } from './merge.js';

export const MAX_ITEMS = 400;
const KEEP_GONE = 180 * 86_400_000;
const STAGES = ['saved', 'applied', 'interview', 'offer'];
/** Starts with a letter or digit, so a name such as __proto__ is never a key. */
const ID = /^[a-z0-9][\w-]{0,79}$/i;

/** @typedef {import('./db.js').Database} Database */
/** @typedef {import('./auth.js').User} User */
/** @typedef {{id: string, title: string, company: string, url: string, slug: string | null, logo: string | null, stage: string, at: string, edited: string, ended: string | null, meet: string | null, deadline: string | null}} Item */

const line = (/** @type {unknown} */ v, /** @type {number} */ max) =>
  // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
  (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** @param {unknown} v @param {number} [latest] */
function moment(v, latest = Date.now() + 3 * 365 * 86_400_000) {
  const t = typeof v === 'string' && v.length < 40 ? Date.parse(v) : NaN;
  return t > 0 ? new Date(Math.min(t, latest)).toISOString() : null;
}

/** One item, rebuilt field by field, or null when it is not one. @param {any} v @param {number} now @returns {Item | null} */
function cleanItem(v, now) {
  if (typeof v !== 'object' || v === null || typeof v.id !== 'string' || !ID.test(v.id) || !STAGES.includes(v.stage)) return null;
  if (typeof v.url !== 'string' || v.url.length > 2000 || !URL.canParse(v.url)) return null;
  const url = new URL(v.url);
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
  const title = line(v.title, 200);
  const at = moment(v.at, now);
  if (!title || !at) return null;
  return {
    id: v.id, title, company: line(v.company, 120), url: url.href, stage: v.stage, at,
    // A clock that runs ahead must not win over every later change.
    edited: moment(v.edited, now) ?? at,
    slug: typeof v.slug === 'string' && /^[a-z0-9-]{1,80}$/.test(v.slug) ? v.slug : null,
    logo: typeof v.logo === 'string' && /^\/(logos\/|api\/logo\?)[\w./?=&%-]{1,200}$/.test(v.logo) ? v.logo : null,
    ended: moment(v.ended), meet: moment(v.meet), deadline: moment(v.deadline),
  };
}

const isMap = (/** @type {unknown} */ v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** @param {any} body @param {number} now */
function clean(body, now) {
  if (!isMap(body.items) || !isMap(body.gone)) fail(400, 'Send a tracker.');
  const sent = Object.values(body.items);
  const removed = Object.entries(body.gone);
  if (sent.length > MAX_ITEMS || removed.length > 4 * MAX_ITEMS) fail(413, `A backup can hold ${MAX_ITEMS} roles. Remove some old ones.`);
  /** @type {Record<string, Item>} */
  const items = {};
  for (const v of sent) { const item = cleanItem(v, now); if (item) items[item.id] = item; }
  /** @type {Record<string, string>} */
  const gone = {};
  for (const [id, when] of removed) { const t = moment(when, now); if (t && ID.test(id)) gone[id] = t; }
  return { items, gone };
}

/**
 * Joins what the device has with the backup, and answers with the result.
 * Only `start` makes a backup, so a device that was left on cannot bring back one its owner deleted.
 * @param {Database} db @param {User} user @param {any} body
 */
export async function syncTracker(db, user, body) {
  await limit(db, `tracker:${user.id}`, 150, 600);
  const now = Date.now();
  const mine = clean(body, now);
  return db.transaction(async (tx) => {
    if (body.start === true) await tx.query(`insert into trackers (user_id, body) values ($1, '{"items":{},"gone":{}}') on conflict do nothing`, [user.id]);
    const { rows: [row] } = await tx.query('select body from trackers where user_id = $1 for update', [user.id]);
    if (!row) return { off: true };
    const next = merge(row.body, mine);
    if (Object.keys(next.items).length > MAX_ITEMS) fail(413, `A backup can hold ${MAX_ITEMS} roles. Remove some old ones.`);
    for (const [id, when] of Object.entries(next.gone)) if (now - Date.parse(when) > KEEP_GONE) delete next.gone[id];
    await tx.query('update trackers set body = $2, updated_at = now() where user_id = $1', [user.id, JSON.stringify(next)]);
    return next;
  });
}

/** @param {Database} db @param {User} user */
export const dropTracker = (db, user) => db.query('delete from trackers where user_id = $1', [user.id]);

/** @param {Database} db @param {User} user */
export const hasBackup = async (db, user) => (await db.query('select 1 from trackers where user_id = $1', [user.id])).rows.length > 0;
