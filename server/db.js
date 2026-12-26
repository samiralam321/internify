// Postgres access. Production uses DATABASE_URL (Neon, Supabase or any
// Postgres). Local development and tests inject an in-process database.
import pg from 'pg';

/**
 * @typedef {{query: (sql: string, params?: unknown[]) => Promise<{rows: any[]}>}} Tx
 * @typedef {Tx & {exec: (sql: string) => Promise<unknown>, transaction: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>}} Database
 */

/** Raise this whenever SCHEMA changes. Changes must keep working with the version already live. */
const SCHEMA_VERSION = 9;
const SCHEMA = `
create table if not exists schema_version (version int primary key, applied_at timestamptz not null default now());
create table if not exists users (
  id uuid primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists login_codes (
  id uuid primary key,
  email text not null,
  code_hash text not null,
  ip_hash text not null,
  attempts int not null default 0,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists login_codes_email on login_codes (email, created_at desc);
create index if not exists login_codes_ip on login_codes (ip_hash, created_at desc);
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists students (
  user_id uuid primary key references users(id) on delete cascade,
  name text not null,
  batch int not null,
  college text not null,
  resume_url text not null,
  profile_url text,
  updated_at timestamptz not null default now()
);
create table if not exists referrers (
  user_id uuid primary key references users(id) on delete cascade,
  name text not null,
  title text not null,
  company text not null,
  company_slug text not null,
  domain text not null,
  helps_with text not null,
  weekly_slots int not null,
  accepting boolean not null default true,
  review text not null default 'pending' check (review in ('approved', 'pending', 'blocked')),
  verified_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists referrers_company on referrers (company_slug);
create table if not exists requests (
  id uuid primary key,
  student_id uuid not null references users(id) on delete cascade,
  referrer_id uuid not null references users(id) on delete cascade,
  job_title text not null,
  job_url text not null,
  note text not null,
  student jsonb not null,
  status text not null default 'sent' check (status in ('sent', 'accepted', 'referred', 'declined', 'withdrawn', 'expired')),
  reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists requests_student on requests (student_id, created_at desc);
create index if not exists requests_referrer on requests (referrer_id, created_at desc);
create unique index if not exists requests_one_live on requests (student_id, referrer_id, job_url) where status in ('sent', 'accepted');
create table if not exists reports (
  reporter_id uuid not null references users(id) on delete cascade,
  referrer_id uuid not null references users(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key (reporter_id, referrer_id)
);
create table if not exists watches (
  user_id uuid not null references users(id) on delete cascade,
  company_slug text not null,
  company text not null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, company_slug)
);
-- Version 2: one account per mailbox, shared limits, lasting blocks, a spare copy of the feed.
alter table users add column if not exists identity text;
update users set identity = case when split_part(email, '@', 2) in ('gmail.com', 'googlemail.com')
  then replace(split_part(email, '@', 1), '.', '') || '@gmail.com' else email end where identity is null;
create unique index if not exists users_identity on users (identity);
create index if not exists sessions_user on sessions (user_id);
create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  n int not null,
  primary key (key, window_start)
);
create table if not exists blocked_people (
  person_hash text primary key,
  created_at timestamptz not null default now()
);
create table if not exists feed_copy (
  id int primary key check (id = 1),
  body jsonb not null,
  saved_at timestamptz not null default now()
);
-- Version 3: logos found for new companies, and alerts for new roles.
create table if not exists logos (
  slug text primary key,
  type text,
  body bytea,
  version text,
  checked_at timestamptz not null default now()
);
create table if not exists seen_roles (
  id text primary key,
  title text not null,
  company text,
  pay text,
  batches int[] not null,
  open_to_all boolean not null,
  first_seen timestamptz not null default now()
);
create index if not exists seen_roles_when on seen_roles (first_seen);
create table if not exists push_subs (
  id text primary key,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  batch int,
  told_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subs_told on push_subs (told_at);
-- Version 4: roles read from employers' own lists, and whether each opening still exists.
create table if not exists boards (
  key text primary key,
  body jsonb,
  read_at timestamptz,
  tried_at timestamptz not null default 'epoch'
);
create table if not exists openings (
  id text primary key,
  closed int not null default 0,
  checked_at timestamptz not null default 'epoch'
);
-- Version 5: a tracker backed up by its owner, and reminders waiting for one device.
create table if not exists trackers (
  user_id uuid primary key references users(id) on delete cascade,
  body jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists reminders (
  sub_id text not null references push_subs(id) on delete cascade,
  item_id text not null,
  kind text not null,
  title text not null,
  company text not null,
  due timestamptz not null,
  send_at timestamptz not null,
  until timestamptz not null,
  sent_at timestamptz,
  primary key (sub_id, item_id, kind)
);
create index if not exists reminders_waiting on reminders (send_at) where sent_at is null;
-- Version 6: alerts for several batches, and for software roles only. No batches yet means the single one above.
alter table push_subs add column if not exists batches int[];
alter table push_subs add column if not exists software boolean not null default false;
alter table seen_roles add column if not exists software boolean;
-- Version 7: which rules proved a logo.
alter table logos add column if not exists rules int not null default 1;
-- Version 8: what each opening asks for, so the list can be sorted by fit on the student's device.
create table if not exists needs (
  id text primary key,
  job jsonb,
  rules int not null default 0,
  tried_at timestamptz not null default 'epoch'
);
-- Version 9: what students say about an opening, and how to get ready for it. "who" is a mark that cannot be read back.
alter table openings add column if not exists open_at timestamptz;
alter table openings add column if not exists hidden boolean not null default false;
alter table needs add column if not exists fee boolean;
create table if not exists role_flags (
  role_id text not null,
  who text not null,
  kind text not null,
  at timestamptz not null default now(),
  primary key (role_id, who)
);
create table if not exists replies (
  role_id text not null,
  who text not null,
  company text not null,
  answer text not null,
  at timestamptz not null default now(),
  primary key (role_id, who)
);
create index if not exists replies_company on replies (company, at);
create table if not exists plans (
  id text primary key,
  body jsonb,
  rules int not null,
  tried_at timestamptz not null
);
insert into schema_version (version) values (${SCHEMA_VERSION}) on conflict do nothing;
`;

/** @type {Database | null} */
let injected = null;
/** @type {Database | null} */
let live = null;
/** @type {Promise<void> | null} */
let ready = null;

/** Used by local development and tests. */
export function setDatabase(/** @type {Database | null} */ db) {
  injected = db;
  ready = null;
}

const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const hasDatabase = () => Boolean(injected || databaseUrl());

/** @returns {Database} */
function connect() {
  // "require" is about to stop checking the server's certificate in pg; keep checking it.
  const connectionString = databaseUrl().replace(/([?&]sslmode=)(prefer|require|verify-ca)\b/, '$1verify-full');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  const pool = new pg.Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000, ...(local || /sslmode=/.test(connectionString) ? {} : { ssl: true }) });
  pool.on('error', (err) => console.error('idle database client failed', err.message));
  return {
    query: (sql, params) => pool.query(sql, params),
    exec: (sql) => pool.query(sql),
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const out = await fn(client);
        await client.query('commit');
        return out;
      } catch (err) {
        await client.query('rollback').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

async function prepare(/** @type {Database} */ db) {
  try {
    const { rows } = await db.query('select max(version)::int as version from schema_version');
    if (rows[0].version >= SCHEMA_VERSION) return;
  } catch { /* a new database has no such table yet */ }
  // Sent as one message, so it is one transaction: every change or none.
  // The lock stops two cold starts from making them at once.
  await db.exec(`select pg_advisory_xact_lock(724001); ${SCHEMA}`);
}

/** Old sign-ins and finished requests are not kept forever. @param {Database} db */
export async function tidy(db) {
  await db.query("delete from login_codes where created_at < now() - interval '1 day'");
  await db.query("delete from rate_limits where window_start < now() - interval '2 days'");
  await db.query('delete from sessions where expires_at < now()');
  await db.query("delete from requests where status <> 'referred' and updated_at < now() - interval '180 days'");
  await db.query("delete from seen_roles where first_seen < now() - interval '120 days'");
  await db.query("delete from openings where checked_at < now() - interval '30 days' and not hidden");
  await db.query("delete from needs where tried_at < now() - interval '30 days'");
  await db.query("delete from role_flags where at < now() - interval '90 days'");
  await db.query("delete from replies where at < now() - interval '400 days'");
  await db.query("delete from plans where tried_at < now() - interval '180 days'");
  await db.query('delete from reminders where until < now()');
  // An app that has not been opened for four months stops getting alerts.
  await db.query("delete from push_subs where updated_at < now() - interval '120 days'");
  // A finished referral stays in the count, without the student's details.
  await db.query("update requests set student = '{}', note = '', reply = null where status = 'referred' and updated_at < now() - interval '180 days' and student <> '{}'");
}

/** Returns the database with its tables in place. */
export async function database() {
  if (!injected && !databaseUrl()) throw new Error('No database configured');
  const db = injected ?? (live ??= connect());
  ready ??= prepare(db).catch((err) => { ready = null; throw err; });
  await ready;
  return db;
}
