// Referral rules. An employee is listed only while three things are true:
// they read mail at a company address in the last 90 days, the domain is
// trusted (or an admin approved it), and nobody has blocked them.
import { randomUUID } from 'node:crypto';
import { classifyWorkEmail, resolveCompany } from './companies.js';
import { fail, httpsUrl, text } from './http.js';
import { notify } from './mail.js';

export const RULES = { verifyDays: 90, replyDays: 7, openRequests: 3, reportsToPause: 3 };

/** @typedef {import('./db.js').Database} Database */
/** @typedef {{id: string, email: string, admin: boolean}} User */

const LISTED = `r.review = 'approved' and r.verified_at > now() - interval '${RULES.verifyDays} days'`;
const USED = `(select count(*) from requests q where q.referrer_id = r.user_id and q.created_at > now() - interval '7 days' and q.status <> 'withdrawn')::int`;

const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173')).replace(/\/$/, '');

async function expireOld(/** @type {Database} */ db) {
  await db.query("update requests set status = 'expired', updated_at = now() where status = 'sent' and expires_at < now()");
}

/** Public list. Never includes an email address. @param {Database} db */
export async function listReferrers(db) {
  const { rows } = await db.query(
    `select r.user_id as id, r.name, r.title, r.company, r.company_slug as "companySlug", r.domain, r.helps_with as "helpsWith",
            r.verified_at as "verifiedAt", greatest(0, r.weekly_slots - ${USED})::int as "slotsLeft",
            (select count(*) from requests q where q.referrer_id = r.user_id and q.status = 'referred')::int as "referredCount"
       from referrers r where ${LISTED} and r.accepting
      order by "slotsLeft" desc, r.verified_at desc limit 500`,
  );
  return rows;
}

/** Everything the signed-in person needs. @param {Database} db @param {User} user */
export async function getMe(db, user) {
  await expireOld(db);
  const [student, referrer, sent, inbox, watches] = await Promise.all([
    db.query('select name, batch, college, resume_url as "resumeUrl", profile_url as "profileUrl" from students where user_id = $1', [user.id]),
    db.query(
      `select r.name, r.title, r.company, r.company_slug as "companySlug", r.domain, r.helps_with as "helpsWith", r.weekly_slots as "weeklySlots",
              r.accepting, r.review, r.verified_at as "verifiedAt", ${USED} as "usedThisWeek",
              (r.verified_at > now() - interval '${RULES.verifyDays} days') as fresh
         from referrers r where r.user_id = $1`, [user.id]),
    db.query(
      `select q.id, q.job_title as "jobTitle", q.job_url as "jobUrl", q.status, q.reply, q.created_at as "createdAt", q.expires_at as "expiresAt",
              r.name as "referrerName", r.title as "referrerTitle", r.company, r.company_slug as "companySlug", q.referrer_id as "referrerId",
              exists (select 1 from reports p where p.reporter_id = $1 and p.referrer_id = q.referrer_id) as reported
         from requests q join referrers r on r.user_id = q.referrer_id where q.student_id = $1 order by q.created_at desc limit 100`, [user.id]),
    db.query(
      `select q.id, q.job_title as "jobTitle", q.job_url as "jobUrl", q.note, q.student, q.status, q.reply, q.created_at as "createdAt", q.expires_at as "expiresAt",
              case when q.status in ('accepted', 'referred') then u.email end as "studentEmail"
         from requests q join users u on u.id = q.student_id where q.referrer_id = $1 and q.status <> 'withdrawn' order by q.created_at desc limit 200`, [user.id]),
    db.query('select company_slug as "companySlug", company from watches where user_id = $1', [user.id]),
  ]);
  return {
    email: user.email,
    admin: user.admin,
    work: classifyWorkEmail(user.email),
    student: student.rows[0] ?? null,
    referrer: referrer.rows[0] ?? null,
    sent: sent.rows,
    inbox: inbox.rows,
    watches: watches.rows,
  };
}

/** @param {Database} db @param {User} user @param {any} body */
export async function saveStudent(db, user, body) {
  const thisYear = new Date().getFullYear();
  const batch = Number(body.batch);
  if (!Number.isInteger(batch) || batch < thisYear - 5 || batch > thisYear + 6) fail(400, 'Choose your graduation year.');
  await db.query(
    `insert into students (user_id, name, batch, college, resume_url, profile_url) values ($1, $2, $3, $4, $5, $6)
     on conflict (user_id) do update set name = excluded.name, batch = excluded.batch, college = excluded.college,
       resume_url = excluded.resume_url, profile_url = excluded.profile_url, updated_at = now()`,
    [user.id, text(body.name, 'Your name', { min: 2, max: 80 }), batch, text(body.college, 'College', { min: 2, max: 120 }),
      httpsUrl(body.resumeUrl, 'Resume link'), body.profileUrl ? httpsUrl(body.profileUrl, 'Profile link') : null],
  );
}

/** @param {Database} db @param {User} user @param {any} body */
export async function saveReferrer(db, user, body) {
  const work = classifyWorkEmail(user.email);
  if (work.kind === 'personal') fail(403, 'Sign in with your work email to refer. A personal address cannot show where you work.');
  if (work.kind === 'campus') fail(403, 'College addresses cannot be used to refer. Sign in with your company email.');
  const slots = Number(body.weeklySlots);
  if (!Number.isInteger(slots) || slots < 1 || slots > 20) fail(400, 'Choose between 1 and 20 requests a week.');
  const name = text(body.name, 'Your name', { min: 2, max: 80 });
  const title = text(body.title, 'Your job title', { min: 2, max: 80 });
  const helpsWith = text(body.helpsWith, 'What you can refer for', { min: 5, max: 280 });
  // A trusted domain fixes the company; nobody can type "Google" from another domain.
  const company = work.kind === 'known' ? { slug: work.slug, name: work.name } : resolveCompany(text(body.company, 'Company', { min: 2, max: 80 }));
  const review = work.kind === 'known' ? 'approved' : 'pending';
  const { rows: [row] } = await db.query(
    `insert into referrers (user_id, name, title, company, company_slug, domain, helps_with, weekly_slots, accepting, review, verified_at)
     select $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now()
     on conflict (user_id) do update set name = excluded.name, title = excluded.title, helps_with = excluded.helps_with,
       weekly_slots = excluded.weekly_slots, accepting = excluded.accepting, company = excluded.company, company_slug = excluded.company_slug,
       -- Changing the claimed company sends an unlisted domain back to review; a block always stays.
       review = case when referrers.review = 'blocked' then 'blocked'
                     when referrers.company_slug = excluded.company_slug and referrers.company = excluded.company then referrers.review
                     else excluded.review end
     returning review, company, company_slug, accepting`,
    [user.id, name, title, company.name, company.slug, work.domain, helpsWith, slots, body.accepting !== false, review],
  );
  if (row.review === 'approved' && row.accepting) await tellWatchers(db, row.company_slug, row.company);
  if (row.review === 'pending') {
    const admin = (process.env.ADMIN_EMAILS ?? '').split(',')[0]?.trim();
    if (admin) await notify({ to: admin, subject: `Review a new referrer at ${row.company}`, text: `${name} (${title}) confirmed a mailbox at ${work.domain} and says they work at ${row.company}.\n\nCheck that the domain belongs to the company before approving: ${siteUrl()}/review` });
  }
  return { review: row.review };
}

async function tellWatchers(/** @type {Database} */ db, /** @type {string} */ slug, /** @type {string} */ company) {
  const { rows } = await db.query(
    `update watches w set notified_at = now() from users u
      where u.id = w.user_id and w.company_slug = $1 and w.notified_at is null returning u.email`, [slug]);
  await Promise.all(rows.slice(0, 50).map((w) => notify({
    to: w.email,
    subject: `Someone at ${company} can now refer you`,
    text: `You asked to hear when a verified employee joins from ${company}. One just did.\n\nSee who: ${siteUrl()}/referrals?company=${slug}\n\nReferrals on Internify are free. Never pay anyone for one.`,
  })));
}

/** @param {Database} db @param {User} user @param {any} body */
export async function createRequest(db, user, body) {
  const referrerId = text(body.referrerId, 'Referrer', { max: 40 });
  if (!/^[0-9a-f-]{36}$/.test(referrerId)) fail(400, 'Choose someone to ask.');
  if (referrerId === user.id) fail(400, 'You cannot ask yourself for a referral.');
  const jobTitle = text(body.jobTitle, 'Role', { min: 2, max: 160 });
  const jobUrl = httpsUrl(body.jobUrl, 'Job link');
  const note = text(body.note, 'Your note', { min: 40, max: 700 });
  await expireOld(db);
  const { rows: [student] } = await db.query('select name, batch, college, resume_url as "resumeUrl", profile_url as "profileUrl" from students where user_id = $1', [user.id]);
  if (!student) fail(400, 'Add your name, college and resume link first.');
  const id = randomUUID();
  const referrer = await db.transaction(async (tx) => {
    // Locks are always taken student first, so two requests cannot deadlock or overshoot a limit.
    await tx.query('select pg_advisory_xact_lock(hashtext($1))', [`student:${user.id}`]);
    await tx.query('select pg_advisory_xact_lock(hashtext($1))', [`referrer:${referrerId}`]);
    const { rows: [r] } = await tx.query(
      `select r.name, r.company, r.accepting, r.weekly_slots - ${USED} as left, u.email from referrers r join users u on u.id = r.user_id where r.user_id = $1 and ${LISTED}`, [referrerId]);
    if (!r || !r.accepting) fail(409, 'This person is not taking requests right now.');
    if (r.left <= 0) fail(409, `${r.name} has reached this week's limit. Try again in a few days or ask someone else.`);
    const { rows: [mine] } = await tx.query(
      `select count(*) filter (where status = 'sent')::int as open,
              count(*) filter (where status in ('sent', 'accepted') and referrer_id = $2 and job_url = $3)::int as same from requests where student_id = $1`,
      [user.id, referrerId, jobUrl]);
    if (mine.same > 0) fail(409, `You already asked ${r.name} about this role.`);
    if (mine.open >= RULES.openRequests) fail(409, `You can have ${RULES.openRequests} unanswered requests at a time. Wait for a reply or withdraw one.`);
    await tx.query(
      `insert into requests (id, student_id, referrer_id, job_title, job_url, note, student, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7, now() + interval '${RULES.replyDays} days')`,
      [id, user.id, referrerId, jobTitle, jobUrl, note, JSON.stringify(student)]);
    return r;
  });
  await notify({
    to: referrer.email,
    subject: `Referral request: ${jobTitle}`,
    text: `Hi ${referrer.name},\n\n${student.name} (${student.college}, batch of ${student.batch}) is asking for a referral for ${jobTitle}.\n\n"${note}"\n\nRead the resume and answer here: ${siteUrl()}/refer\n\nIt closes by itself in ${RULES.replyDays} days if you are busy.`,
  });
  return { id };
}

const MOVES = {
  accepted: { from: ['sent'], by: 'referrer' },
  declined: { from: ['sent', 'accepted'], by: 'referrer' },
  referred: { from: ['accepted'], by: 'referrer' },
  withdrawn: { from: ['sent', 'accepted'], by: 'student' },
};

/** @param {Database} db @param {User} user @param {any} body */
export async function moveRequest(db, user, body) {
  const to = /** @type {keyof typeof MOVES} */ (String(body.status));
  const move = Object.hasOwn(MOVES, to) ? MOVES[to] : fail(400, 'Unknown answer.');
  const id = text(body.id, 'Request', { max: 40 });
  if (!/^[0-9a-f-]{36}$/.test(id)) fail(400, 'Unknown request.');
  const reply = body.reply ? text(body.reply, 'Message', { max: 500 }) : null;
  await expireOld(db);
  const owner = move.by === 'referrer' ? 'referrer_id' : 'student_id';
  const { rows: [row] } = await db.query(
    `update requests set status = $1, reply = coalesce($2, reply), updated_at = now()
      where id = $3 and ${owner} = $4 and status = any($5) returning student_id, referrer_id, job_title`,
    [to, reply, id, user.id, move.from]);
  if (!row) fail(409, 'This request has already moved on. Refresh to see its latest state.');
  if (move.by === 'referrer') {
    const { rows: [who] } = await db.query('select u.email, r.name, r.company from users u, referrers r where u.id = $1 and r.user_id = $2', [row.student_id, row.referrer_id]);
    const said = reply ? `\n\nThey wrote: "${reply}"` : '';
    const line = {
      accepted: `${who.name} at ${who.company} said yes to referring you for ${row.job_title}. They can now see your email and may write to you directly.`,
      referred: `${who.name} marked your referral for ${row.job_title} at ${who.company} as submitted. Watch your inbox for a message from the company.`,
      declined: `${who.name} at ${who.company} cannot refer you for ${row.job_title} this time. That request slot is free again, so you can ask someone else.`,
    }[/** @type {'accepted' | 'referred' | 'declined'} */ (to)];
    await notify({
      to: who.email,
      subject: { accepted: `${who.name} will refer you`, referred: `You have been referred at ${who.company}`, declined: `An answer on your ${who.company} request` }[/** @type {'accepted' | 'referred' | 'declined'} */ (to)],
      text: `${line}${said}\n\nSee it here: ${siteUrl()}/referrals\n\nIf anyone asks you for money, report them on that page.`,
    });
  }
}

/** Only someone who sent a request to this person can report them. @param {Database} db @param {User} user @param {any} body */
export async function reportReferrer(db, user, body) {
  const referrerId = text(body.referrerId, 'Referrer', { max: 40 });
  if (!/^[0-9a-f-]{36}$/.test(referrerId)) fail(400, 'Unknown person.');
  const reason = text(body.reason, 'What happened', { min: 10, max: 600 });
  const { rows } = await db.query('select 1 from requests where student_id = $1 and referrer_id = $2 limit 1', [user.id, referrerId]);
  if (!rows.length) fail(403, 'You can report someone after you have sent them a request.');
  await db.query('insert into reports (reporter_id, referrer_id, reason) values ($1, $2, $3) on conflict (reporter_id, referrer_id) do update set reason = excluded.reason', [user.id, referrerId, reason]);
  await db.query(
    `update referrers set review = 'pending' where user_id = $1 and review = 'approved'
       and (select count(*) from reports where referrer_id = $1) >= ${RULES.reportsToPause}`, [referrerId]);
  const admin = (process.env.ADMIN_EMAILS ?? '').split(',')[0]?.trim();
  if (admin) await notify({ to: admin, subject: 'A referrer was reported', text: `Reason: ${reason}\n\nReview: ${siteUrl()}/review` });
}

/** @param {Database} db @param {User} user @param {any} body */
export async function setWatch(db, user, body) {
  const company = resolveCompany(text(body.company, 'Company', { min: 2, max: 80 }));
  if (body.on === false) {
    await db.query('delete from watches where user_id = $1 and company_slug = $2', [user.id, company.slug]);
    return;
  }
  const { rows: [n] } = await db.query('select count(*)::int as n from watches where user_id = $1', [user.id]);
  if (n.n >= 25) fail(409, 'You can watch up to 25 companies.');
  await db.query('insert into watches (user_id, company_slug, company) values ($1, $2, $3) on conflict (user_id, company_slug) do update set notified_at = null', [user.id, company.slug, company.name]);
}

/** @param {Database} db @param {User} user */
export async function reviewQueue(db, user) {
  if (!user.admin) fail(403, 'Only an Internify admin can open this page.');
  const { rows } = await db.query(
    `select r.user_id as id, r.name, r.title, r.company, r.domain, r.review, r.verified_at as "verifiedAt", u.email,
            coalesce((select json_agg(p.reason order by p.created_at desc) from reports p where p.referrer_id = r.user_id), '[]'::json) as reports
       from referrers r join users u on u.id = r.user_id
      where r.review <> 'approved' or exists (select 1 from reports p where p.referrer_id = r.user_id)
      order by (r.review = 'pending') desc, r.created_at desc limit 200`);
  return rows;
}

/** @param {Database} db @param {User} user @param {any} body */
export async function reviewReferrer(db, user, body) {
  if (!user.admin) fail(403, 'Only an Internify admin can do this.');
  const review = body.approve ? 'approved' : 'blocked';
  const id = text(body.id, 'Referrer', { max: 40 });
  if (!/^[0-9a-f-]{36}$/.test(id)) fail(400, 'Unknown person.');
  const { rows: [row] } = await db.query(
    `update referrers r set review = $1 from users u where u.id = r.user_id and r.user_id = $2 returning u.email, r.name, r.company, r.company_slug, r.accepting`, [review, id]);
  if (!row) fail(404, 'That person is no longer here.');
  if (review === 'approved') {
    await db.query('delete from reports where referrer_id = $1', [id]);
    await notify({ to: row.email, subject: 'You are listed as a referrer', text: `Hi ${row.name},\n\nWe checked your company domain and you are now listed as a verified employee of ${row.company}.\n\nYour requests will appear here: ${siteUrl()}/refer` });
    if (row.accepting) await tellWatchers(db, row.company_slug, row.company);
  }
}

/** Removes the person and everything attached to them. @param {Database} db @param {User} user */
export async function deleteAccount(db, user) {
  await db.transaction(async (tx) => {
    await tx.query('delete from login_codes where email = $1', [user.email]);
    await tx.query('delete from users where id = $1', [user.id]);
  });
}
