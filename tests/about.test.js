import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, beforeEach, test } from 'node:test';
import { GET, POST } from '../api/role.js';
import { AGREE, ENOUGH, asksFee } from '../server/about.js';
import { readNeeds } from '../server/fit.js';
import { forgetJobTexts } from '../server/jobtext.js';
import { checkOpenings, closedIds } from '../server/openings.js';
import { checkedPlan, writePlan } from '../server/plan.js';
import { announce } from '../server/push.js';
import { call, db, mail, read, setup, signIn } from './helpers.js';

const role = (id, over = {}) => ({ id, title: 'SDE Intern', company: 'Acme', companySlug: 'acme', kind: 'internship', pay: '₹50,000 a month', batches: [2027], openToAll: false, official: true, applyUrl: `https://careers.acme.com/${id}`, firstPostedAt: new Date().toISOString(), ...over });
const JOB = role('acmejob1');
const PAGE = `<main>Requirements\nStrong knowledge of Java and SQL\nExperience with REST APIs and Git\n${'We care about people and good work. '.repeat(14)}</main>`;
const web = (html, status = 200) => async () => new Response(html, { status, headers: { 'content-type': 'text/html' } });

let ip = 0;
const send = async (op, body, from = `10.1.0.${ip += 1}`, headers = {}) => {
  const res = await POST(new Request(`http://localhost/api/role?op=${op}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', host: 'localhost', 'x-real-ip': from, ...headers } }));
  return { status: res.status, body: await res.json() };
};
const about = async (id = JOB.id) => (await GET(new Request(`http://localhost/api/role?id=${id}`))).json();
const page = async (query) => (await GET(new Request(`http://localhost/api/role?${query}`))).text();

before(async () => { process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret'; setup(); await signIn('warm@example.org'); });
beforeEach(async () => {
  forgetJobTexts();
  for (const t of ['role_flags', 'replies', 'plans', 'needs', 'openings', 'seen_roles', 'rate_limits']) await db.query(`delete from ${t}`);
  await announce(db, [JOB]);
});

test('"checked open" is shown only after the page was really seen open', async () => {
  assert.equal((await about()).openAt, null);
  await checkOpenings(db, [JOB], web('', 403));
  assert.equal((await about()).openAt, null, 'a page that refuses proves nothing');
  await db.query("update openings set checked_at = 'epoch'");
  await checkOpenings(db, [JOB], web('ok'));
  const { openAt } = await about();
  assert.ok(Date.now() - Date.parse(openAt) < 60_000);
  await db.query("update openings set checked_at = 'epoch', open_at = now() - interval '5 hours'");
  await checkOpenings(db, [JOB], web('', 404));
  assert.ok(Date.now() - Date.parse((await about()).openAt) > 4 * 3_600_000, 'a gone page is not a fresh check');
});

test('one report changes nothing for others, and enough of them only warn', async () => {
  await checkOpenings(db, [JOB], web('ok'));
  await db.query("update openings set checked_at = now() - interval '1 hour'");
  const device = randomUUID();
  for (let i = 0; i < 4; i += 1) assert.equal((await send('flag', { id: JOB.id, kind: 'closed', device })).status, 200);
  assert.equal((await about()).closed, 0, 'one device counts once');
  assert.ok((await db.query('select checked_at < now() - interval \'1 year\' as due from openings')).rows[0].due, 'the page is looked at again');
  for (let i = 1; i < AGREE; i += 1) await send('flag', { id: JOB.id, kind: 'closed', device: randomUUID() });
  assert.equal((await about()).closed, AGREE);
  assert.equal((await closedIds(db, [JOB.id])).size, 0, 'students cannot take a role off the list');
});

test('one network cannot pose as many students', async () => {
  const from = '10.9.9.9';
  const codes = [];
  for (let i = 0; i < 6; i += 1) codes.push((await send('flag', { id: JOB.id, kind: 'fake', device: randomUUID() }, from)).status);
  assert.deepEqual(codes, [200, 200, 429, 429, 429, 429]);
  assert.equal((await about()).fake, 0);
  for (let i = 0; i < 8; i += 1) await send('reply', { id: JOB.id, answer: 'call', device: randomUUID() }, from);
  assert.equal((await about()).replies, null);
});

test('an admin is told about a fake role once, and decides', async () => {
  mail.length = 0;
  for (let i = 0; i < AGREE + 2; i += 1) await send('flag', { id: JOB.id, kind: 'fake', device: randomUUID() });
  assert.equal(mail.filter((m) => /looks fake/.test(m.subject)).length, 1);
  assert.equal((await about()).fake, AGREE + 2);
  const someone = await signIn('student@example.org');
  assert.equal((await call('role.decide', { id: JOB.id, hide: true }, someone)).status, 403);
  assert.equal((await read(someone, 'review')).roles, undefined);
  const boss = await signIn('boss@example.org');
  assert.deepEqual((await read(boss, 'review')).roles, [{ id: JOB.id, title: 'SDE Intern', company: 'Acme', hidden: false, closed: 0, fake: AGREE + 2 }]);
  assert.equal((await call('role.decide', { id: JOB.id, hide: true }, boss)).status, 200);
  assert.ok((await closedIds(db, [JOB.id])).has(JOB.id));
  assert.equal((await call('role.decide', { id: JOB.id, hide: false }, boss)).status, 200);
  assert.equal((await closedIds(db, [JOB.id])).size, 0);
  assert.equal((await about()).fake, 0);
});

test('what students heard stays hidden until enough of them answered', async () => {
  const other = role('acmejob2', { company: 'ACME' });
  await announce(db, [other]);
  const first = randomUUID();
  await send('reply', { id: JOB.id, answer: 'none', device: first });
  await send('reply', { id: JOB.id, answer: 'call', device: first });
  await send('reply', { id: other.id, answer: 'no', device: randomUUID() });
  for (let i = 2; i < ENOUGH - 1; i += 1) await send('reply', { id: JOB.id, answer: 'none', device: randomUUID() });
  assert.equal((await about()).replies, null);
  await send('reply', { id: JOB.id, answer: 'none', device: randomUUID() });
  assert.deepEqual((await about()).replies, { told: ENOUGH, calls: 1, no: 1 }, 'the newest answer of a device counts, over all roles of the company');
});

test('nothing stored says who sent it', async () => {
  const device = randomUUID();
  await send('flag', { id: JOB.id, kind: 'fake', device }, '203.0.113.7');
  await send('reply', { id: JOB.id, answer: 'no', device }, '203.0.113.7');
  const all = JSON.stringify((await Promise.all(['role_flags', 'replies', 'rate_limits'].map((t) => db.query(`select * from ${t}`)))).map((r) => r.rows));
  assert.ok(!all.includes(device) && !all.includes('203.0.113.7'));
});

test('bad input is refused', async () => {
  const device = randomUUID();
  for (const [op, body, headers, status] of [
    ['flag', { id: "x' or 1=1", kind: 'fake', device }, {}, 400], ['flag', { id: JOB.id, kind: 'spam', device }, {}, 400], ['flag', { id: JOB.id, kind: 'fake' }, {}, 400],
    ['flag', { id: 'unknown-role', kind: 'fake', device }, {}, 404], ['reply', { id: JOB.id, answer: 'maybe', device }, {}, 400], ['drop', {}, {}, 404],
    ['flag', { id: JOB.id, kind: 'fake', device }, { origin: 'https://evil.example' }, 403],
  ]) assert.equal((await send(op, body, undefined, headers)).status, status, JSON.stringify([op, body]));
  assert.equal((await GET(new Request('http://localhost/api/role?id=%3Cscript%3E'))).status, 400);
});

test('a page that asks for money is noticed, and one that warns about it is not', async () => {
  for (const s of ['Selected students pay a registration fee of ₹499.', 'A refundable deposit is needed before joining.', 'Training charges: ₹2,000', 'Security deposit of ₹5000']) assert.ok(asksFee(s), s);
  for (const s of ['There is no application fee.', 'We never ask for a registration fee.', 'Beware of anyone who asks for a processing fee.', 'Registration is free.', 'We do not charge any application fee at any stage.', 'Relocation and joining bonus']) assert.ok(!asksFee(s), s);
  await readNeeds(db, [JOB], web(PAGE.replace('</main>', '\nPay a registration fee of ₹499 to confirm.</main>')));
  assert.equal((await about()).fee, true);
});

const ANSWER = {
  readable: true,
  topics: [{ topic: 'Java', quote: 'Strong knowledge of Java', cover: 'Collections, exceptions and threads' }, { topic: 'SQL', quote: 'Java and SQL', cover: 'Joins, group by and indexes' }, { topic: 'Rust', quote: 'Five years of Rust', cover: 'Ownership' }],
  questions: [{ ask: 'What does an index do in a database?', tip: 'It finds rows without reading the whole table, and makes writes slower.' }, { ask: 'How is a list different from a set?', tip: 'A set has no duplicates, and finds an item faster.' }, { ask: 'Tell me about one project.', tip: 'The problem, your part, and one hard thing.' }, { ask: 'What does Acme usually ask in round one?', tip: 'This company often asks about graphs.' }],
};
const ai = (answer, seen = []) => async (url, init) => {
  if (!String(url).includes('groq')) return web(PAGE)();
  seen.push(JSON.parse(init.body));
  return answer ? Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] }) : new Response('', { status: 429 });
};

test('a plan keeps only what the job page asks for, and claims nothing about interviews', () => {
  const plan = checkedPlan(ANSWER, PAGE);
  assert.deepEqual(plan.topics.map((t) => t.topic), ['Java', 'SQL']);
  assert.equal(plan.questions.length, 3);
  const [q, ...rest] = ANSWER.questions;
  const tipFor = (tip) => checkedPlan({ ...ANSWER, questions: [{ ...q, tip }, ...rest] }, PAGE).questions[0].tip;
  assert.equal(tipFor('A good answer covers: the problem and your part.'), 'The problem and your part.');
  assert.ok(tipFor('Say what an index is and why it helps. '.repeat(20)).endsWith('helps.'));
  assert.match(tipFor('words without an end '.repeat(40)), /[a-z]…$/);
  assert.equal(checkedPlan({ ...ANSWER, topics: [] }, PAGE), null);
  assert.equal(checkedPlan({ ...ANSWER, readable: false }, PAGE), null);
  assert.equal(checkedPlan(null, PAGE), null);
});

test('a plan is written once for everyone, one at a time, and without AI nothing breaks', async (t) => {
  t.after(() => { delete process.env.GROQ_API_KEY; });
  delete process.env.GROQ_API_KEY;
  const jobs = [role('contest1', { kind: 'challenge' }), JOB, role('acmejob3')];
  await readNeeds(db, jobs, web(PAGE));
  assert.equal(await writePlan(db, jobs, ai(ANSWER)), null, 'off without a key');
  process.env.GROQ_API_KEY = 'test-key';
  const seen = [];
  const both = await Promise.all([writePlan(db, jobs, ai(ANSWER, seen)), writePlan(db, jobs, ai(ANSWER, seen))]);
  assert.equal(both.filter(Boolean).length, 1);
  assert.equal(seen.length, 1);
  assert.equal((await about()).plan.topics.length, 2, 'the newest job first');
  assert.equal(await writePlan(db, jobs, ai(ANSWER, seen)), null, 'the next one waits');
  await db.query("update plans set tried_at = now() - interval '2 minutes'");
  assert.equal(await writePlan(db, jobs, ai(null)), null);
  assert.equal((await db.query("select count(*)::int as n from plans where tried_at < now() - interval '21 hours'")).rows[0].n, 1, 'a busy AI is asked again the same day');
  await db.query("update plans set tried_at = now() - interval '25 hours'");
  assert.ok(await writePlan(db, jobs, ai(ANSWER)));
  await db.query("update plans set tried_at = now() - interval '25 hours'");
  assert.equal(await writePlan(db, jobs, ai(ANSWER, seen)), null, 'nothing is written twice');
});

test('a shared link previews the role and leads to it, whatever is in the title', async () => {
  await announce(db, [role('evil-role', { title: '"><script>alert(1)</script>', company: 'A&B' })]);
  const html = await page('share=evil-role');
  assert.ok(!html.includes('<script'));
  assert.match(html, /url=\/\?role=evil-role"/);
  assert.match(await page(`share=${JOB.id}`), /og:title" content="SDE Intern at Acme"/);
  for (const bad of ['share=nothing-here', 'share="><b>', 'batch=20270', 'batch="><b>']) { const s = await page(bad); assert.match(s, /url=\/"/); assert.ok(!s.includes('<b>')); }
  await db.query('delete from feed_copy');
  await db.query('insert into feed_copy (id, body) values (1, $1)', [JSON.stringify({ jobs: [JOB, role('acmejob4', { batches: [], openToAll: true }), role('acmejob5', { batches: [2028] })] })]);
  assert.match(await page('batch=2027'), /2 internships and jobs open for the 2027 batch/);
});
