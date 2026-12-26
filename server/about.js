// What Internify knows about one opening beyond its post: whether its page is still up,
// what students said about it, and how to get ready for it. No accounts, and no names kept.
import { createHash } from 'node:crypto';
import { resolveCompany } from './companies.js';
import { fail, text } from './http.js';
import { limit } from './limits.js';
import { notify, quoted, siteUrl } from './mail.js';
import { planOf } from './plan.js';
import { requireAdmin } from './referrals.js';

/** This many different devices must agree before anyone is told. */
export const AGREE = 3;
/** Fewer answers than this say little, and could point at one person. */
export const ENOUGH = 5;

/** @typedef {import('./db.js').Database} Database */
const hash = (/** @type {string} */ s) => createHash('sha256').update(s).digest('hex').slice(0, 32);
const roleId = (/** @type {unknown} */ v) => (typeof v === 'string' && /^[\w-]{6,64}$/.test(v) ? v : fail(400, 'Open the role again and try once more.'));

/** @param {Database} db @param {unknown} id */
export async function aboutRole(db, id) {
  const role = roleId(id);
  const { rows: [r] } = await db.query(
    `select s.company, o.open_at as "openAt", coalesce(n.fee, false) as fee,
            (select count(*)::int from role_flags f where f.role_id = $1 and f.kind = 'closed' and f.at > now() - interval '30 days') as closed,
            (select count(*)::int from role_flags f where f.role_id = $1 and f.kind = 'fake') as fake
       from (select $1::text as id) x left join seen_roles s on s.id = x.id left join openings o on o.id = x.id left join needs n on n.id = x.id`, [role]);
  const [plan, replies] = await Promise.all([planOf(db, role), r.company ? repliesFrom(db, r.company) : null]);
  return { openAt: r.openAt, fee: r.fee, closed: r.closed >= AGREE ? r.closed : 0, fake: r.fake >= AGREE ? r.fake : 0, plan, replies };
}

/** @param {Database} db @param {string} company */
async function repliesFrom(db, company) {
  const { rows: [n] } = await db.query(
    `select count(*)::int as told, count(*) filter (where answer = 'call')::int as calls, count(*) filter (where answer = 'no')::int as no
       from replies where company = $1 and at > now() - interval '365 days'`, [resolveCompany(company).slug]);
  return n.told >= ENOUGH ? n : null;
}

/** Who sent something, as a mark that cannot be read back. It only stops one device from counting twice. @param {any} body @param {string} ip @param {Database} db */
async function sender(db, body, ip) {
  if (typeof body.device !== 'string' || !/^[0-9a-f-]{36}$/.test(body.device)) fail(400, 'Reload the page and try again.');
  // A campus shares one address, so this allows many people and still stops a flood.
  await limit(db, `about:${hash(ip)}`, 60, 3600);
  await limit(db, `about:${hash(body.device)}`, 20, 3600);
  return hash(`device ${body.device}`);
}
/** @param {Database} db @param {string} id @returns {Promise<{title: string, company: string | null}>} */
async function known(db, id) {
  const { rows: [role] } = await db.query('select title, company from seen_roles where id = $1', [id]);
  return role ?? fail(404, 'This role is no longer listed.');
}

/** "This is closed" or "This looks fake". @param {Database} db @param {any} body @param {string} ip */
export async function flagRole(db, body, ip) {
  const id = roleId(body.id);
  if (body.kind !== 'closed' && body.kind !== 'fake') fail(400, 'Choose what is wrong.');
  const who = await sender(db, body, ip);
  const role = await known(db, id);
  // One person with several browsers must not look like several students.
  await limit(db, `flag:${hash(ip)}:${id}`, AGREE - 1, 86_400, 'This was already reported from your network today. Thank you.');
  const { rows: [was] } = await db.query('select kind from role_flags where role_id = $1 and who = $2', [id, who]);
  await db.query('insert into role_flags (role_id, who, kind) values ($1, $2, $3) on conflict (role_id, who) do update set kind = excluded.kind, at = now()', [id, who, body.kind]);
  if (body.kind === 'closed') {
    // Look at the page again soon, instead of in a few hours.
    await db.query("update openings set checked_at = 'epoch' where id = $1 and closed = 0 and checked_at < now() - interval '15 minutes'", [id]);
    return;
  }
  const { rows: [{ n }] } = await db.query("select count(*)::int as n from role_flags where role_id = $1 and kind = 'fake'", [id]);
  const admin = (process.env.ADMIN_EMAILS ?? '').split(',')[0]?.trim();
  if (admin && n === AGREE && was?.kind !== 'fake') await notify({ to: admin, subject: 'Students say a role looks fake', text: `${quoted(role.title)}${role.company ? ` at ${quoted(role.company)}` : ''}\n\nReview: ${siteUrl()}/review` });
}

/** "Did you hear back?" The newest answer of a device counts. @param {Database} db @param {any} body @param {string} ip */
export async function tellReply(db, body, ip) {
  const id = roleId(body.id);
  if (!['call', 'no', 'none'].includes(body.answer)) fail(400, 'Choose an answer.');
  const who = await sender(db, body, ip);
  const { company } = await known(db, id);
  if (!company) return;
  await limit(db, `reply:${hash(ip)}:${id}`, ENOUGH - 2, 86_400);
  await db.query('insert into replies (role_id, who, company, answer) values ($1, $2, $3, $4) on conflict (role_id, who) do update set answer = excluded.answer, at = now()', [id, who, resolveCompany(company).slug, body.answer]);
}

/** Roles that students reported, for the review page. @param {Database} db @param {import('./auth.js').User} user */
export async function flaggedRoles(db, user) {
  requireAdmin(user);
  const { rows } = await db.query(
    `select f.role_id as id, s.title, s.company, coalesce(o.hidden, false) as hidden,
            count(*) filter (where f.kind = 'closed')::int as closed, count(*) filter (where f.kind = 'fake')::int as fake
       from role_flags f join seen_roles s on s.id = f.role_id left join openings o on o.id = f.role_id
      group by 1, 2, 3, 4 order by 6 desc, 5 desc limit 100`);
  return rows;
}

/** @param {Database} db @param {import('./auth.js').User} user @param {any} body */
export async function decideRole(db, user, body) {
  requireAdmin(user);
  if (typeof body.hide !== 'boolean') fail(400, 'Choose hide or keep.');
  const id = roleId(text(body.id, 'Role', { max: 64 }));
  await db.query("insert into openings (id, hidden) values ($1, $2) on conflict (id) do update set hidden = excluded.hidden", [id, body.hide]);
  if (!body.hide) await db.query('delete from role_flags where role_id = $1', [id]);
}

const FEE = /\b(?:registration|application|processing|training|joining|enrol?lment|onboarding|certificat\w+) (?:fees?|charges?)\b|\b(?:security|refundable|caution) (?:deposit|amount)\b/i;
const NOT_FEE = /\b(?:no|not|never|without|free|nil|zero|waived?|fraud\w*|scams?|beware|cautious|any|anyone|do(?:es)?n['’]?t|asks?|asking|reimburs\w*|report)\b/i;
/** Whether a job page asks applicants for money. Most pages that mention a fee say there is none. @param {string} page */
export const asksFee = (page) => page.split(/\n+|(?<=[.!?])\s+/).some((line) => FEE.test(line) && !NOT_FEE.test(line));

const safe = (/** @type {string} */ s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** @param {string} title @param {string} about @param {string} to */
function goOn(title, about, to) {
  const [t, d] = [safe(title), safe(about)];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t}</title><meta name="description" content="${d}"><meta property="og:site_name" content="Internify"><meta property="og:type" content="website"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:image" content="${safe(siteUrl())}/icons/icon-512.png"><meta name="twitter:card" content="summary"><meta http-equiv="refresh" content="0;url=${to}"></head><body style="font-family:sans-serif"><a href="${to}">${t}</a></body></html>`;
}
const HOME = 'Internify: live internships and jobs for your batch';

/** The page behind a link to everything open for one batch. @param {Database | null} db @param {string} year */
export async function batchPage(db, year) {
  if (!/^20\d\d$/.test(year)) return goOn(HOME, 'Pick your graduation year. See what is open for you right now.', '/');
  const { rows: [copy] } = db ? await db.query("select count(*)::int as n from feed_copy, jsonb_array_elements(body->'jobs') j where feed_copy.id = 1 and saved_at > now() - interval '1 day' and (j->'openToAll' = 'true' or j->'batches' @> $1::jsonb)", [year]) : { rows: [] };
  return goOn(`${copy?.n > 1 ? `${copy.n} internships and jobs` : 'Internships and jobs'} open for the ${year} batch`, 'Updated through the day. Free, with no sign-up.', `/?batch=${year}`);
}

/** The small page behind a shared link: chat apps read its title for their preview, and people go straight on to the role. @param {Database | null} db @param {string} id */
export async function sharePage(db, id) {
  const role = db && /^[\w-]{6,64}$/.test(id) ? (await db.query('select title, company, pay, batches, open_to_all as open from seen_roles where id = $1', [id])).rows[0] : null;
  const title = role ? `${role.title}${role.company ? ` at ${role.company}` : ''}` : HOME;
  const about = role ? [role.pay, role.open ? 'Open to any batch' : role.batches.length && `For the batch${role.batches.length > 1 ? 'es' : ''} of ${role.batches.join(', ')}`, 'See details, your fit and how to get referred.'].filter(Boolean).join(' · ') : 'Pick your graduation year. See what is open for you right now.';
  return goOn(title, about, role ? `/?role=${id}` : '/');
}
