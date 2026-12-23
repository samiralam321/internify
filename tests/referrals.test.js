import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { ask, call, db, employee, idOf, mail, read, refProfile, setup, signIn, student } from './helpers.js';

before(setup);

test('full referral: ask, accept, refer; emails stay private until accepted', async () => {
  const emp = await employee('asha@amazon.com');
  const stu = await student('ravi@example.org');
  const id = await idOf('asha@amazon.com');
  const pub = await read();
  assert.ok(!JSON.stringify(pub).includes('asha@amazon.com'));
  assert.equal((await call('request.create', ask(id), stu)).status, 200);
  assert.equal((await call('request.create', ask(id), stu)).status, 409, 'no duplicate');
  let inbox = (await read(emp)).me.inbox;
  assert.equal(inbox[0].studentEmail, null);
  assert.equal(inbox[0].student.college, 'NIT Patna');
  assert.equal((await call('request.move', { id: inbox[0].id, status: 'referred' }, emp)).status, 409, 'must accept first');
  assert.equal((await call('request.move', { id: inbox[0].id, status: 'accepted' }, stu)).status, 409, 'a student cannot accept');
  assert.equal((await call('request.move', { id: inbox[0].id, status: 'accepted', reply: 'Happy to help' }, emp)).status, 200);
  inbox = (await read(emp)).me.inbox;
  assert.equal(inbox[0].studentEmail, 'ravi@example.org');
  assert.equal((await call('request.move', { id: inbox[0].id, status: 'referred' }, emp)).status, 200);
  assert.equal((await read(stu)).me.sent[0].status, 'referred');
  assert.ok(!JSON.stringify((await read(stu)).me).includes('asha@amazon.com'));
  assert.ok(mail.some((m) => m.to === 'ravi@example.org' && /referred at Amazon/.test(m.subject)));
  assert.equal((await read()).referrers.find((r) => r.id === id).referredCount, 1);
});

test('limits hold under parallel requests', async () => {
  await employee('cap@adobe.com', { weeklySlots: 2 });
  const id = await idOf('cap@adobe.com');
  const students = await Promise.all(['p1', 'p2', 'p3', 'p4'].map((n) => student(`${n}@example.org`)));
  const res = await Promise.all(students.map((c) => call('request.create', ask(id), c)));
  assert.deepEqual(res.map((r) => r.status).sort(), [200, 200, 409, 409]);
  await employee('wide@oracle.com', { weeklySlots: 20 });
  await employee('wider@oracle.com', { weeklySlots: 20 });
  const wide = [await idOf('wide@oracle.com'), await idOf('wider@oracle.com')];
  const one = await student('eager@example.org');
  const many = await Promise.all([1, 2, 3, 4, 5].map((n) => call('request.create', ask(wide[n % 2], n), one)));
  assert.equal(many.filter((r) => r.status === 200).length, 3);
});

test('verification lapses after 90 days and returns after signing in again', async () => {
  await employee('old@uber.com', { name: 'Lapsed' });
  await db.query("update referrers set verified_at = now() - interval '91 days' where name = 'Lapsed'");
  assert.ok(!(await read()).referrers.some((r) => r.name === 'Lapsed'));
  await db.query("update login_codes set created_at = now() - interval '2 minutes' where email = 'old@uber.com'");
  await signIn('old@uber.com');
  assert.ok((await read()).referrers.some((r) => r.name === 'Lapsed'));
});

test('unanswered requests expire and three reports take a person off the list', async () => {
  await employee('bad@cisco.com', { name: 'Shady', weeklySlots: 10 });
  const id = await idOf('bad@cisco.com');
  const outsider = await student('out@example.org');
  assert.equal((await call('report', { referrerId: id, reason: 'asked me for money' }, outsider)).status, 403);
  for (const n of ['r1', 'r2', 'r3']) {
    const c = await student(`${n}@example.org`);
    await call('request.create', ask(id), c);
    if (n === 'r1') {
      await db.query('update requests set expires_at = now() - interval \'1 hour\' where referrer_id = $1', [id]);
      assert.equal((await read(c)).me.sent[0].status, 'expired');
    }
    assert.equal((await call('report', { referrerId: id, reason: 'asked me for money' }, c)).status, 200);
  }
  assert.ok(!(await read()).referrers.some((r) => r.name === 'Shady'));
});

test('watchers hear once when someone joins', async () => {
  const w = await signIn('watch@example.org');
  await call('watch', { company: 'Atlassian' }, w);
  const c = await employee('new@atlassian.com');
  await call('referrer.save', refProfile, c);
  assert.equal(mail.filter((m) => m.to === 'watch@example.org' && /Atlassian/.test(m.subject)).length, 1);
});
