// Each test here plays someone trying to misuse the site.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { POST } from '../api/app.js';
import { quoted } from '../server/mail.js';
import { ask, call, codeFor, db, employee, idOf, mail, read, refProfile, setup, signIn, stuProfile, student } from './helpers.js';

before(setup);

test('a blocked referrer cannot read students or answer them, even in a new account', async () => {
  const emp = await employee('mole@nvidia.com', { name: 'Mole' });
  const id = await idOf('mole@nvidia.com');
  const stu = await student('target@example.org');
  await call('request.create', ask(id), stu);
  const request = (await read(emp)).me.inbox[0];
  assert.ok(request.student.resumeUrl);
  const admin = await signIn('boss@example.org');
  assert.equal((await call('review.decide', { id }, admin)).status, 400, 'an unclear answer changes nothing');
  assert.equal((await call('review.decide', { id, approve: false }, admin)).status, 200);
  assert.deepEqual((await read(emp)).me.inbox, []);
  assert.equal((await call('request.move', { id: request.id, status: 'accepted' }, emp)).status, 409);
  assert.equal((await read(stu)).me.sent[0].status, 'declined', 'the student gets the slot back');
  // Deleting the account and starting again does not undo the block.
  await call('account.delete', {}, emp);
  const again = await employee('mole@nvidia.com', { name: 'Mole' });
  assert.equal((await read(again)).me.referrer.review, 'blocked');
  assert.ok(!(await read()).referrers.some((r) => r.name === 'Mole'));
  assert.ok(!JSON.stringify((await db.query('select * from blocked_people')).rows).includes('nvidia'), 'only a scrambled mark is kept');
});

test('someone taken off by reports cannot return with a new account', async () => {
  const c = await employee('paid@intel.com', { name: 'Paid', weeklySlots: 5 });
  const id = await idOf('paid@intel.com');
  for (const n of ['x1', 'x2', 'x3']) {
    const s = await student(`${n}@example.org`);
    await call('request.create', ask(id), s);
    await call('report', { referrerId: id, reason: 'asked me for money' }, s);
  }
  assert.deepEqual((await read(c)).me.inbox, [], 'student details are hidden while paused');
  await call('account.delete', {}, c);
  await employee('paid@intel.com', { name: 'Paid' });
  assert.ok(!(await read()).referrers.some((r) => r.name === 'Paid'));
});

test('one mailbox is one person', async () => {
  assert.equal((await call('login.start', { email: 'many+1@gmail.com' })).status, 400);
  const a = await signIn('first.last@gmail.com');
  await db.query("update login_codes set created_at = now() - interval '2 minutes'");
  const b = await signIn('f.irstlast@googlemail.com');
  assert.equal((await read(a)).me.email, (await read(b)).me.email);
});

test('a code only works in the browser that asked for it', async () => {
  const email = 'victim@example.org';
  const mine = await call('login.start', { email });
  const code = codeFor(email);
  assert.equal((await call('login.finish', { email, code })).status, 400, 'no cookie');
  const stranger = await call('login.start', { email: 'stranger@example.org' });
  for (let i = 0; i < 6; i += 1) assert.equal((await call('login.finish', { email, code }, stranger.cookie)).status, 400);
  assert.equal((await call('login.finish', { email, code }, mine.cookie)).status, 200, 'the stranger used up none of the tries');
});

test('codes for one address stop after a day of asking', async () => {
  const email = 'bombed@example.org';
  const send = (ip) => call('login.start', { email }, null, { 'x-real-ip': ip });
  const age = () => db.query("update login_codes set created_at = created_at - interval '20 minutes' where email = $1", [email]);
  for (let i = 0; i < 6; i += 1) { assert.equal((await send('9.9.9.9')).status, 200); await age(); }
  assert.equal((await send('9.9.9.9')).status, 429, 'one network cannot use up every code');
  for (let i = 0; i < 4; i += 1) { assert.equal((await send('8.8.8.8')).status, 200); await age(); }
  assert.equal((await send('7.7.7.7')).status, 429);
});

test('sending and withdrawing cannot flood an inbox', async () => {
  await employee('calm@visa.com', { weeklySlots: 20 });
  const id = await idOf('calm@visa.com');
  const s = await student('flood@example.org');
  const results = [];
  for (let i = 1; i <= 5; i += 1) {
    results.push((await call('request.create', ask(id, i), s)).status);
    const live = (await read(s)).me.sent.find((r) => r.status === 'sent');
    if (live) await call('request.move', { id: live.id, status: 'withdrawn' }, s);
  }
  assert.deepEqual(results, [200, 200, 429, 429, 429]);
  assert.equal(mail.filter((m) => m.to === 'calm@visa.com' && /Referral request/.test(m.subject)).length, 2);
});

test('the admin is told once, not on every save', async () => {
  const c = await employee('new@some-startup.io', { company: 'Some Startup' });
  for (let i = 0; i < 3; i += 1) await call('referrer.save', { ...refProfile, company: 'Some Startup' }, c);
  assert.equal(mail.filter((m) => m.to === 'boss@example.org' && /Some Startup/.test(m.subject)).length, 1);
});

test('nobody can send their own link under our name', async () => {
  await employee('safe@sap.com');
  const s = await student('phish@example.org');
  await call('request.create', { ...ask(await idOf('safe@sap.com')), note: 'Please log in at https://evil.example/login or www.evil.example or evil.example/reset to see my resume.' }, s);
  const sent = mail.filter((m) => m.to === 'safe@sap.com' && /Referral request/.test(m.subject)).at(-1);
  assert.ok(!/evil\.example/.test(sent.text), sent.text);
  assert.equal(quoted('I use Node.js and Go'), 'I use Node.js and Go');
});

test('a declined student is hidden again', async () => {
  const emp = await employee('brief@adobe.com');
  const s = await student('shy@example.org');
  await call('request.create', ask(await idOf('brief@adobe.com')), s);
  await call('request.move', { id: (await read(emp)).me.inbox[0].id, status: 'declined' }, emp);
  const q = (await read(emp)).me.inbox[0];
  assert.equal(q.student.resumeUrl, null);
  assert.equal(q.note, null);
  assert.equal(q.studentEmail, null);
});

test('admin pages need a recent sign-in', async () => {
  await db.query("update login_codes set created_at = now() - interval '2 minutes'");
  const admin = await signIn('boss@example.org');
  assert.ok((await read(admin, 'review')).queue);
  await db.query("update sessions set expires_at = expires_at - interval '25 hours' where user_id = $1", [await idOf('boss@example.org')]);
  assert.match((await read(admin, 'review')).error, /last 24 hours/);
  assert.ok((await read(admin)).me, 'the ordinary sign-in still works');
});

test('one person cannot touch another person’s requests', async () => {
  const owner = await employee('owner@ibm.com');
  const other = await employee('other@ibm.com');
  const s = await student('mine@example.org');
  const t = await student('theirs@example.org');
  await call('request.create', ask(await idOf('owner@ibm.com')), s);
  const { id } = (await read(owner)).me.inbox[0];
  assert.equal((await call('request.move', { id, status: 'accepted' }, other)).status, 409);
  assert.equal((await call('request.move', { id, status: 'withdrawn' }, t)).status, 409);
  assert.deepEqual((await read(other)).me.inbox, []);
  assert.deepEqual((await read(t)).me.sent, []);
});

test('unsafe links, hidden characters and forged posts are refused', async () => {
  const c = await signIn('input@example.org');
  for (const resumeUrl of ['http://example.org/r', 'https://127.0.0.1/r', 'https://[::1]/r', 'https://localhost/r', 'https://a:b@example.org/', 'data:text/html,x'])
    assert.equal((await call('student.save', { ...stuProfile, resumeUrl }, c)).status, 400, resumeUrl);
  await call('student.save', { ...stuProfile, name: 'Ra\u202evi\u200b\nBcc: all' }, c);
  assert.equal((await read(c)).me.student.name, 'Ravi Bcc: all');
  assert.equal((await call('student.save', { ...stuProfile, name: { a: 1 } }, c)).status, 400);
  assert.equal((await call('student.save', stuProfile, c, { 'sec-fetch-site': 'cross-site' })).status, 403);
  assert.equal((await call('student.save', { ...stuProfile, name: "'; drop table users; --" }, c)).status, 200);
  assert.ok((await read(c)).me);
});

test('over https the sign-in cookie is locked to this site', async () => {
  const res = await POST(new Request('https://site.example/api/app?op=login.start', { method: 'POST', headers: { 'content-type': 'application/json', host: 'site.example' }, body: JSON.stringify({ email: 'tls@example.org' }) }));
  assert.match(res.headers.getSetCookie()[0], /^__Host-internify_login=[0-9a-f-]{36}; Path=\/; HttpOnly; SameSite=Strict; Max-Age=600; Secure$/);
  assert.match(res.headers.get('cache-control'), /no-store/);
});

test('signing out everywhere ends every session, and a script is slowed down', async () => {
  const a = await signIn('lost@example.org');
  await db.query("update login_codes set created_at = now() - interval '2 minutes'");
  const b = await signIn('lost@example.org');
  await call('logout.all', {}, a);
  assert.equal((await read(b)).me, null);
  const c = await signIn('script@example.org');
  const seen = await Promise.all(Array.from({ length: 65 }, () => call('student.save', stuProfile, c)));
  assert.ok(seen.some((r) => r.status === 429));
});
