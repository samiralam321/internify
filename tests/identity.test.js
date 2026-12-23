import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { classifyWorkEmail } from '../server/companies.js';
import { call, codeFor, employee, idOf, read, refProfile, setup, signIn, stuProfile, db, student } from './helpers.js';

before(setup);

test('email domains', () => {
  assert.equal(classifyWorkEmail('a@amazon.com').kind, 'known');
  assert.equal(classifyWorkEmail('a@in.ibm.com').slug, 'ibm');
  assert.equal(classifyWorkEmail('a@notamazon.com').kind, 'unknown');
  assert.equal(classifyWorkEmail('a@amazon.com.evil.io').kind, 'unknown');
  assert.equal(classifyWorkEmail('a@gmail.com').kind, 'personal');
  assert.equal(classifyWorkEmail('a@iitb.ac.in').kind, 'campus');
  assert.equal(classifyWorkEmail('a@mit.edu').kind, 'campus');
});

test('sign-in: wrong codes run out, a code works once, resends are limited', async () => {
  const email = 'lock@example.org';
  const { cookie } = await call('login.start', { email });
  assert.equal((await call('login.start', { email })).status, 429);
  const good = codeFor(email);
  const bad = good === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i += 1) assert.equal((await call('login.finish', { email, code: bad }, cookie)).status, 400);
  assert.equal((await call('login.finish', { email, code: good }, cookie)).status, 400, 'locked after 5 tries');
  const second = 'once@example.org';
  const other = await call('login.start', { email: second });
  const ok = await call('login.finish', { email: second, code: codeFor(second) }, other.cookie);
  assert.match(ok.raw, /HttpOnly; SameSite=Strict/);
  assert.equal((await call('login.finish', { email: second, code: codeFor(second) }, other.cookie)).status, 400);
});

test('only a work mailbox can refer, and the company cannot be faked', async () => {
  const gmail = await signIn('fake@gmail.com');
  assert.equal((await call('referrer.save', { ...refProfile, company: 'Google' }, gmail)).status, 403);
  const campus = await signIn('prof@iitd.ac.in');
  assert.equal((await call('referrer.save', refProfile, campus)).status, 403);
  await employee('real@microsoft.com', { company: 'Google' });
  const mine = (await read()).referrers.filter((r) => r.name === 'Asha K' && r.domain === 'microsoft.com');
  assert.deepEqual(mine.map((r) => r.company), ['Microsoft']);
});

test('an unknown domain stays hidden until an admin approves it', async () => {
  const c = await employee('me@google-careers.io', { company: 'Google', name: 'Impostor' });
  assert.equal((await read(c)).me.referrer.review, 'pending');
  assert.ok(!(await read()).referrers.some((r) => r.name === 'Impostor'));
  assert.equal((await call('review.decide', { id: await idOf('me@google-careers.io'), approve: true }, c)).status, 403);
  const admin = await signIn('boss@example.org');
  const { queue } = await read(admin, 'review');
  assert.ok(queue.some((q) => q.name === 'Impostor' && q.domain === 'google-careers.io'));
  await call('review.decide', { id: await idOf('me@google-careers.io'), approve: false }, admin);
  await call('referrer.save', { ...refProfile, company: 'Another', name: 'Impostor' }, c);
  assert.equal((await read(c)).me.referrer.review, 'blocked', 'editing cannot undo a block');
});

test('forged and malformed requests are refused', async () => {
  const c = await signIn('safe@example.org');
  assert.equal((await call('student.save', stuProfile, c, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('student.save', stuProfile, c, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await call('student.save', { ...stuProfile, resumeUrl: 'javascript:alert(1)' }, c)).status, 400);
  assert.equal((await call('student.save', stuProfile)).status, 401);
  assert.equal((await call('request.move', { id: 'x', status: 'constructor' }, c)).status, 400);
  assert.equal((await call('login.start', { email: 'a@b.com\r\nBcc: x@y.com' })).status, 400);
});

test('deleting an account removes the person and their requests', async () => {
  const c = await student('gone@example.org');
  assert.equal((await call('account.delete', {}, c)).status, 200);
  assert.equal((await read(c)).me, null);
  assert.equal((await db.query("select 1 from users where email = 'gone@example.org'")).rows.length, 0);
});
