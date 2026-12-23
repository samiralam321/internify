import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { before, test } from 'node:test';
import { POST as push } from '../api/push.js';
import { merge } from '../server/merge.js';
import { remind, setSender } from '../server/push.js';
import { call, db, read, setup, signIn } from './helpers.js';
import { remindersFor } from '../src/lib/reminders.ts';

before(() => { process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret'; setup(); });
const t = (/** @type {number} */ hoursAgo) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
const item = (id, more = {}) => ({ id, title: 'SDE Intern', company: 'Acme', url: 'https://acme.example/jobs/1', stage: 'saved', at: t(50), edited: t(50), ...more });
const copy = (list, gone = {}) => ({ items: Object.fromEntries(list.map((i) => [i.id, i])), gone });
const sync = (c, body) => call('tracker.sync', body, c);

test('two copies join to the same list whichever comes first', () => {
  const phone = copy([item('a', { stage: 'applied', edited: t(1) }), item('b')], { c: t(1) });
  const laptop = copy([item('a', { edited: t(9) }), item('c', { edited: t(5) }), item('d')], { b: t(60) });
  const one = merge(phone, laptop);
  assert.deepEqual(Object.keys(one.items).sort(), ['a', 'b', 'd'], 'c was removed later than it changed; b came back after it was removed');
  assert.equal(one.items.a.stage, 'applied');
  assert.deepEqual(Object.entries(merge(laptop, phone).items).sort(), Object.entries(one.items).sort());
  assert.deepEqual(merge(one, one), one);
});

test('a backup follows its owner to another device, and removing a role sticks', async () => {
  const a = await signIn('two@example.org');
  assert.deepEqual((await sync(a, copy([item('x')]))).body, { off: true }, 'nothing is stored unless asked');
  assert.equal((await db.query('select * from trackers')).rows.length, 0);
  assert.equal((await sync(a, { ...copy([item('x'), item('y')]), start: true })).status, 200);
  assert.equal((await read(a)).me.backup, true);
  await db.query("update login_codes set created_at = now() - interval '2 minutes'");
  const b = await signIn('two@example.org');
  const there = (await sync(b, copy([], { y: t(0) }))).body;
  assert.deepEqual(Object.keys(there.items), ['x']);
  assert.deepEqual(Object.keys((await sync(a, copy([item('x'), item('y')]))).body.items), ['x'], 'the old copy does not bring it back');
});

test('nobody reaches another person’s tracker', async () => {
  const a = await signIn('mine@example.org');
  await sync(a, { ...copy([item('secret')]), start: true });
  assert.equal((await sync(null, copy([]))).status, 401);
  const b = await signIn('nosy@example.org');
  assert.deepEqual((await sync(b, { ...copy([]), start: true, user_id: 'x', email: 'mine@example.org' })).body, { items: {}, gone: {} });
  assert.equal((await call('tracker.off', {}, b)).status, 200);
  assert.deepEqual(Object.keys((await sync(a, copy([]))).body.items), ['secret']);
  assert.ok(!JSON.stringify(await read()).includes('secret'));
  assert.equal((await call('tracker.sync', copy([]), a, { origin: 'https://evil.example' })).status, 403);
});

test('starting from two devices at once loses nothing', async () => {
  const a = await signIn('race@example.org');
  await Promise.all(['p', 'q', 'r'].map((id) => sync(a, { ...copy([item(id)]), start: true })));
  assert.deepEqual(Object.keys((await sync(a, copy([]))).body.items).sort(), ['p', 'q', 'r']);
});

test('only clean items are stored', async () => {
  const a = await signIn('mess@example.org');
  const bad = [item('js', { url: 'javascript:alert(1)' }), item('login', { url: 'https://u:p@x.example/' }), item('stage', { stage: 'boss' }), item('../x'), item('noat', { at: 'soon' }), null, 5, { id: '__proto__', title: 'x' }];
  const body = JSON.stringify({ items: {}, gone: {}, start: true }).replace('"items":{}', `"items":{"__proto__":{"polluted":1},${bad.map((b, i) => `"k${i}":${JSON.stringify(b)}`).join(',')},"ok":${JSON.stringify(item('ok', { title: 'A\u202eB\u0000', logo: 'https://evil.example/x.png', edited: '2099-01-01T00:00:00Z', extra: 'x'.repeat(50) }))}}`);
  const { body: out } = await sync(a, JSON.parse(body));
  assert.deepEqual(Object.keys(out.items), ['ok']);
  assert.equal(out.items.ok.logo, null);
  assert.equal(out.items.ok.title, 'A B');
  assert.ok(!('extra' in out.items.ok));
  assert.ok(Date.parse(out.items.ok.edited) <= Date.now(), 'a clock that runs ahead does not win for ever');
  assert.equal({}.polluted, undefined);
  assert.equal((await sync(a, { items: [], gone: {} })).status, 400);
  assert.equal((await sync(a, copy(Array.from({ length: 401 }, (_, i) => item(`n${i}`))))).status, 413);
  assert.equal((await sync(a, copy([item('big', { note: 'x'.repeat(450_000) })]))).status, 413);
});

test('turning it off, or deleting the account, deletes the copy', async () => {
  const a = await signIn('leave@example.org');
  const count = async () => (await db.query("select 1 from trackers t join users u on u.id = t.user_id where u.email = 'leave@example.org'")).rows.length;
  await sync(a, { ...copy([item('x')]), start: true });
  await call('tracker.off', {}, a);
  assert.equal(await count(), 0);
  assert.deepEqual((await sync(a, copy([item('x')]))).body, { off: true }, 'another device cannot bring it back');
  await sync(a, { ...copy([item('x')]), start: true });
  await call('account.delete', {}, a);
  assert.equal((await db.query('select 1 from trackers')).rows.length, (await db.query('select 1 from trackers t join users u on u.id = t.user_id')).rows.length);
  assert.equal(await count(), 0);
});

test('reminders fall on the right mornings', () => {
  const now = Date.parse('2026-12-23T06:00:00Z');
  const at = '2026-12-01T06:00:00.000Z';
  const of = (more) => remindersFor({ x: { ...item('x', { at, edited: at }), ...more } }, now).map((r) => `${r.kind} ${r.at}`);
  // Last moment of 30 December in India.
  assert.deepEqual(of({ deadline: '2026-12-30T18:30:00Z' }), ['closes-tomorrow 2026-12-29T04:30:00.000Z', 'closes-today 2026-12-30T02:30:00.000Z']);
  assert.deepEqual(of({ stage: 'interview', meet: '2026-12-26T09:30:00Z' }), ['interview-tomorrow 2026-12-25T04:30:00.000Z', 'interview-today 2026-12-26T02:30:00.000Z']);
  assert.deepEqual(of({ stage: 'applied', at: '2026-12-20T06:00:00Z' }), ['follow-up 2027-01-03T04:30:00.000Z']);
  assert.deepEqual(of({ deadline: '2026-12-30T18:30:00Z', ended: at }), []);
  assert.deepEqual(of({ deadline: '2026-12-24T18:29:00Z', at: '2026-12-23T05:59:00Z' }), ['closes-today 2026-12-24T02:30:00.000Z'], 'a role saved after ten is not announced the same day');
  assert.deepEqual(of({ deadline: 'nonsense' }), []);
});

const device = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: createECDH('prime256v1').generateKeys('base64url'), auth: randomBytes(16).toString('base64url') } });
const post = async (op, body) => (await push(new Request(`http://localhost/api/push?op=${op}`, { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost' }, body: JSON.stringify(body) }))).status;
const day = Math.floor(Date.now() / 86_400_000) * 86_400_000 + 6 * 3_600_000; // 11:30 in India
const iso = (/** @type {number} */ h) => new Date(day + h * 3_600_000).toISOString();
const rem = (id, more = {}) => ({ id, kind: 'closes-tomorrow', title: 'SDE Intern', company: 'Acme', due: iso(30), at: iso(-1), until: iso(12), ...more });

test('a reminder is sent once, by day, to its own device', async () => {
  const sent = [];
  let status = 201;
  setSender(async (s, payload) => { sent.push([s.endpoint.split('/').pop(), JSON.parse(payload)]); return status; });
  const [a, b] = [device('a'), device('b')];
  for (const d of [a, b]) assert.equal(await post('save', { ...d, batch: 2028 }), 200);
  assert.equal(await post('remind', { endpoint: device('stranger').endpoint, list: [rem('x')] }), 409);
  assert.equal(await post('remind', { endpoint: a.endpoint, list: [rem('x'), rem('later', { at: iso(5) })] }), 200);
  assert.equal(await post('remind', { endpoint: b.endpoint, list: [rem('x'), rem('y', { kind: 'interview-tomorrow', due: iso(27.5) })] }), 200);
  assert.equal(await remind(db, day + 14 * 3_600_000), 0, 'not at night');
  await Promise.all([remind(db, day), remind(db, day)]);
  assert.deepEqual(sent.map((s) => s[0]).sort(), ['a', 'b']);
  const of = (n) => sent.find((s) => s[0] === n)[1];
  assert.deepEqual(of('a'), { title: 'Closes tomorrow: SDE Intern', body: 'You saved this role at Acme. Apply before it goes.', url: '/tracker?item=x', tag: 'tracker' });
  assert.equal(of('b').title, '2 things in your tracker');
  assert.match(of('b').body, /^Interview for SDE Intern at Acme tomorrow, /);
  sent.length = 0;
  await post('remind', { endpoint: a.endpoint, list: [rem('x'), rem('later', { at: iso(5) })] });
  await remind(db, day + 60_000);
  assert.equal(sent.length, 0, 'sending the same list again changes nothing');
  await post('remind', { endpoint: a.endpoint, list: [rem('x', { at: iso(-0.5) })] });
  status = 503;
  await remind(db, day + 120_000);
  status = 201;
  await remind(db, day + 180_000);
  assert.equal(sent.length, 2, 'a moved date counts again, and a busy push service is tried again');
  await post('remind', { endpoint: a.endpoint, list: [] });
  assert.equal((await db.query("select 1 from reminders where item_id = 'later'")).rows.length, 0);
  assert.equal(await remind(db, day + 13 * 86_400_000), 0, 'nothing is told after its time');
  await post('drop', { endpoint: b.endpoint });
  assert.equal((await db.query('select 1 from reminders')).rows.length, 0, 'turning alerts off deletes them');
});

test('reminders take only known kinds and real dates', async () => {
  const d = device('strict');
  await post('save', { ...d, batch: 2028 });
  for (const bad of [rem('x', { kind: 'win-money' }), rem('../x'), rem('x', { at: 'soon' }), rem('x', { due: '2099-01-01T00:00:00Z' }), rem('x', { title: '' }), null])
    assert.equal(await post('remind', { endpoint: d.endpoint, list: [bad] }), 400, JSON.stringify(bad));
  assert.equal(await post('remind', { endpoint: d.endpoint, list: Array.from({ length: 121 }, (_, i) => rem(`i${i}`)) }), 400);
  assert.equal(await post('remind', { endpoint: 'https://evil.example/x', list: [] }), 400);
});
