import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { GET, POST } from '../api/app.js';
import { setDevSecret } from '../server/auth.js';
import { setDatabase } from '../server/db.js';
import { setMailer } from '../server/mail.js';

export const mail = [];
export let db;
let ipSeq = 0;

export function setup() {
  process.env.ADMIN_EMAILS = 'boss@example.org';
  setDevSecret('test-secret-test-secret-test-secret');
  db = new PGlite();
  setDatabase(db);
  setMailer(async (m) => { mail.push(m); });
}

export async function call(op, body, cookie, headers = {}) {
  const res = await POST(new Request(`http://localhost/api/app?op=${op}`, {
    method: 'POST', body: JSON.stringify(body ?? {}),
    headers: { 'content-type': 'application/json', host: 'localhost', ...(cookie ? { cookie } : {}), ...headers },
  }));
  return { status: res.status, body: await res.json(), cookie: res.headers.getSetCookie()[0]?.split(';')[0], raw: res.headers.getSetCookie().join('\n') };
}
export const read = async (cookie, op = '') => (await GET(new Request(`http://localhost/api/app?op=${op}`, { headers: cookie ? { cookie } : {} }))).json();
export const codeFor = (email) => mail.filter((m) => m.to === email && /code/.test(m.subject)).at(-1).subject.slice(0, 6);

export async function signIn(email) {
  const start = await call('login.start', { email }, null, { 'x-real-ip': `10.0.0.${ipSeq += 1}` });
  assert.equal(start.status, 200, JSON.stringify(start.body));
  const done = await call('login.finish', { email, code: codeFor(email) }, start.cookie);
  assert.equal(done.status, 200, JSON.stringify(done.body));
  return done.cookie;
}
export const refProfile = { name: 'Asha K', title: 'SDE II', helpsWith: 'Backend and SDE intern roles', weeklySlots: 2 };
export const stuProfile = { name: 'Ravi', batch: 2027, college: 'NIT Patna', resumeUrl: 'drive.google.com/file/d/1' };
export const ask = (referrerId, n = 1) => ({ referrerId, jobTitle: 'SDE Intern', jobUrl: `https://amazon.jobs/${n}`, note: 'I built a queue service in Go with 2k users and fit the backend team well.' });
export async function student(email) { const c = await signIn(email); assert.equal((await call('student.save', stuProfile, c)).status, 200); return c; }
export async function employee(email, extra = {}) { const c = await signIn(email); const r = await call('referrer.save', { ...refProfile, ...extra }, c); assert.equal(r.status, 200, JSON.stringify(r.body)); return c; }
export const idOf = async (email) => (await db.query('select id from users where email = $1', [email])).rows[0].id;

