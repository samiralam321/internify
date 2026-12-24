import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { POST } from '../api/fit.js';
import { resetFeedMemory } from '../server/feed.js';
import { aiFit, checked, settle, withoutContacts } from '../server/ai.js';
import { compare, essentials, readJob } from '../shared/fit.js';
import { forgetJobTexts } from '../server/jobtext.js';
import { db, idOf, read, setup, signIn } from './helpers.js';

const RESUME = `Ravi Kumar, ravi@example.com, +91 98765 43210, github.com/ravi-k
B.Tech Computer Science, NIT Patna, graduating 2027, CGPA 8.4
Built a queue service in Go used by 2,000 students. Skills: Go, SQL, React, Linux.
Won a college hackathon with a bus tracking app written in Kotlin.`;
const JOB = `We need a backend intern. ${'You will build services in Go and SQL with the platform team. '.repeat(10)}`;
const GOOD = { readable: true, eligibility: null, verdict: 'strong', summary: 'You have what they ask for.', matches: [{ need: 'Go', quote: 'Built a queue service in Go' }, { need: 'AWS', quote: 'Three years of AWS' }], gaps: [{ need: 'Docker', must: false, step: 'Try it at https://evil.example today.' }], tips: ['Move the queue project to the top.'] };
const role = { id: 'abc123abc123', title: 'Backend Intern', company: 'Acme', applyUrl: 'https://careers.acme.com/1', official: true, batches: [2027], openToAll: false, eligibility: null, location: 'Pune', kind: 'internship' };
const BIG = 'openai/gpt-oss-120b';
const MIDDLE = 'qwen/qwen3.8-27b';
const SMALL = 'openai/gpt-oss-20b';

/** What the pretend service was asked, and what it answers for each model. */
let asked = [];
let answers;
const says = (body, finish = 'stop') => () => Response.json({ choices: [{ finish_reason: finish, message: { content: typeof body === 'string' || body === null ? body : JSON.stringify(body) } }], usage: { prompt_tokens: 900, completion_tokens: 300 } });
const breaks = (status, wait) => () => Response.json({ error: { message: 'secret detail' } }, { status, headers: wait ? { 'retry-after': String(wait) } : {} });
const realFetch = globalThis.fetch;
const service = async (url, init) => {
  if (url !== 'https://api.groq.com/openai/v1/chat/completions') return new Response('', { status: 404 });
  const body = JSON.parse(init.body);
  asked.push({ headers: init.headers, body, raw: init.body });
  return (answers[body.model] ?? says(GOOD))();
};

before(async () => {
  setup();
  globalThis.fetch = service;
  await signIn('warm@example.org'); // makes the tables
  await db.query('insert into feed_copy (id, body) values (1, $1)', [JSON.stringify({ jobs: [role, { ...role, id: 'oldbatch0001', batches: [2025] }, { ...role, id: 'closedsite01', official: false }] })]);
});
after(() => { globalThis.fetch = realFetch; });
beforeEach(async () => {
  asked = []; answers = {}; forgetJobTexts(); resetFeedMemory();
  delete process.env.AI_PER_DAY; delete process.env.AI_PER_STUDENT; delete process.env.GROQ_URL;
  process.env.GROQ_API_KEY = 'test-key';
  await db.query("delete from rate_limits where key like 'ai%'");
});

const send = async (body, cookie, headers = {}) => {
  const res = await POST(new Request('http://localhost/api/fit', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', host: 'localhost', ...(cookie ? { cookie } : {}), ...headers } }));
  return { status: res.status, body: await res.json() };
};
const userOf = async (email) => { await signIn(email); return { id: await idOf(email), email }; };
const good = { id: role.id, resume: RESUME, job: JOB };

test('sends no contact details, and keeps only matches that are in the resume', async () => {
  const { status, body } = await send(good, await signIn('a@example.org'));
  assert.equal(status, 200, JSON.stringify(body));
  assert.deepEqual(body.fit.matches, [{ need: 'Go', quote: 'Built a queue service in Go' }]);
  assert.equal(body.left, 9);
  assert.equal(body.model, BIG);
  assert.doesNotMatch(JSON.stringify(body), /evil\.example/);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].body.model, BIG);
  assert.equal(asked[0].body.response_format.json_schema.strict, true);
  assert.equal(asked[0].headers.authorization, 'Bearer test-key');
  assert.doesNotMatch(asked[0].raw, /ravi@example|98765|ravi-k|a@example\.org/);
  assert.match(asked[0].raw, /CGPA 8\.4.*2,000 students/s);
});

test('is refused without a sign-in, from another site, without a key, and with bad input', async () => {
  const cookie = await signIn('b@example.org');
  assert.equal((await send(good)).status, 401);
  assert.equal((await send(good, cookie, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send({ ...good, resume: 'short' }, cookie)).status, 400);
  assert.equal((await send({ ...good, resume: { a: 1 } }, cookie)).status, 400);
  assert.equal((await send({ ...good, id: "x' or 1=1" }, cookie)).status, 400);
  assert.equal((await send({ ...good, resume: 'x'.repeat(100_000) }, cookie)).status, 413);
  assert.equal((await read()).ai, true);
  delete process.env.GROQ_API_KEY;
  assert.equal((await send(good, cookie)).status, 503);
  assert.equal((await read()).ai, false);
  assert.equal(asked.length, 0);
});

test('each student and the whole site have a daily limit, also when pressed many times at once', async () => {
  const cookie = await signIn('c@example.org');
  const many = await Promise.all(Array.from({ length: 13 }, () => send(good, cookie)));
  assert.deepEqual([many.filter((r) => r.status === 200).length, many.filter((r) => r.status === 429).length, asked.length], [10, 3, 10]);
  process.env.AI_PER_DAY = '11';
  const other = await signIn('d@example.org');
  assert.equal((await send(good, other)).status, 200);
  assert.match((await send(good, other)).body.error, /All free AI checks/);
  assert.equal(asked.length, 11);
});

test('the next model answers when one is busy, blocked or unclear', async () => {
  const user = await userOf('e@example.org');
  for (const bad of [breaks(429), breaks(403), breaks(404), breaks(503), breaks(413), says('not json'), says(null), says(GOOD, 'length'), says({ ...GOOD, matches: [] }), () => { throw new TypeError('fetch failed'); }]) {
    asked = []; answers = { [BIG]: bad };
    await db.query("delete from rate_limits where key like 'ai%'");
    assert.equal((await aiFit(db, user, good, '1.1.1.1')).fit.verdict, 'strong');
    assert.deepEqual(asked.map((a) => a.body.model), [BIG, MIDDLE]);
    asked = []; answers = { [BIG]: bad, [MIDDLE]: bad };
    assert.equal((await aiFit(db, user, good, '1.1.1.1')).fit.verdict, 'strong');
    assert.deepEqual(asked.map((a) => a.body.model), [BIG, MIDDLE, SMALL]);
    assert.ok(asked.every((a) => a.body.include_reasoning === false && ['low', 'medium'].includes(a.body.reasoning_effort)));
  }
});

test('a check without an answer is not counted, and errors tell nothing private', async () => {
  const user = await userOf('f@example.org');
  const logs = [];
  const { error, log } = console;
  console.error = (...a) => logs.push(a.join(' ')); console.log = console.error;
  try {
    for (const [bad, tries] of [[breaks(429), 3], [breaks(429, 20), 3], [breaks(401), 1], [breaks(403), 3], [says('{'), 3]]) {
      asked = []; answers = { [BIG]: bad, [MIDDLE]: bad, [SMALL]: bad };
      await assert.rejects(aiFit(db, user, good, '1.1.1.2'), (err) => err.status === 503 && !/secret|key/i.test(err.message));
      assert.equal(asked.length, tries);
      assert.equal((await db.query('select n from rate_limits where key = $1', [`ai:${user.id}`])).rows[0].n, 0);
    }
    // Used up for the day on every model is told apart from a busy minute.
    answers = { [BIG]: breaks(429, 9000), [MIDDLE]: breaks(429, 4000), [SMALL]: breaks(429, 30_000) };
    await assert.rejects(aiFit(db, user, good, '1.1.1.2'), (err) => err.status === 429 && /in a few hours.*not counted/.test(err.message));
    answers = { [BIG]: breaks(429, 9000), [MIDDLE]: breaks(429, 12), [SMALL]: breaks(429, 9000) };
    await assert.rejects(aiFit(db, user, good, '1.1.1.2'), (err) => err.status === 503);
    answers = { [BIG]: says({ ...GOOD, readable: false }) };
    await assert.rejects(aiFit(db, user, good, '1.1.1.2'), (err) => err.status === 422);
  } finally { Object.assign(console, { error, log }); }
  assert.doesNotMatch(logs.join('\n'), /Ravi|queue service|test-key|secret/);
});

test('asks for the job text when it cannot be read, without calling the AI', async () => {
  const user = await userOf('g@example.org');
  for (const id of ['closedsite01', role.id, 'notinthelist']) assert.deepEqual(await aiFit(db, user, { id, resume: RESUME }, '1.1.1.3'), { need: 'job' });
  assert.equal(asked.length, 0);
  assert.equal((await db.query('select 1 from rate_limits where key = $1', [`ai:${user.id}`])).rows.length, 0);
});

test('the fixed rules decide the batch, whatever the model says', async () => {
  const user = await userOf('h@example.org');
  const { fit } = await aiFit(db, user, { ...good, id: 'oldbatch0001' }, '1.1.1.4');
  assert.equal(fit.verdict, 'stretch');
  assert.match(fit.warnings[0], /2025 graduates, and your resume says 2027/);
});

test('long texts stay inside the free plan, and keys may have stray spaces', async () => {
  process.env.GROQ_API_KEY = ' test-key\n';
  const user = await userOf('i@example.org');
  await aiFit(db, user, { id: role.id, resume: `${RESUME} ${'Go and SQL projects. '.repeat(900)}`, job: JOB.repeat(20) }, '1.1.1.5');
  const { messages, max_completion_tokens: max } = asked[0].body;
  // About four characters are one token.
  assert.ok(messages.reduce((n, m) => n + m.content.length, 0) / 4 + max < 7000);
  assert.equal(asked[0].headers.authorization, 'Bearer test-key');
});

test('a tip never offers a line the student could not honestly write', () => {
  const kept = (tip) => checked({ ...GOOD, tips: [tip] }, RESUME).tips.length === 1;
  for (const bad of ['Add a short line like "Integrated REST API for real-time bus data" under that project.', 'Write “Led a team of 5” first.', "Add 'Deployed on AWS' to your skills.", 'Say "used by 9,000 students".']) assert.ok(!kept(bad), bad);
  for (const fine of ['Move the bus tracking app to the top.', 'Start with "Built a queue service in Go used by 2,000 students".', "Put 'queue service' first, because it's backend work.", "Say what the app's users liked and what you'd change.", 'If your app used an API, say which one.']) assert.ok(kept(fine), fine);
});

test('a missing skill is something to learn, never something to claim', () => {
  const step = (s) => checked({ ...GOOD, gaps: [{ need: 'rEST APIs', must: true, step: s }] }, RESUME).gaps[0];
  // The first two are what the real model wrote.
  for (const bad of ['Mention that your Go queue service exposes a REST API and uses JSON.', 'Add a line describing how you use AI coding assistants in your projects.', 'Add a brief note about communicating in English.', '']) assert.match(step(bad).step, /^If you have done this/, bad);
  for (const fine of ['Add a small REST API to one of your projects.', 'Write tests for your queue service.', 'Practise data structures every day for a month.', 'Put your app in a Docker container.']) assert.equal(step(fine).step, fine);
  assert.deepEqual(checked({ ...GOOD, tips: ['Mention in the internship description that you used Git for version control', 'Emphasize that the bus tracking app won a hackathon'] }, RESUME).tips, ['Emphasize that the bus tracking app won a hackathon']);
  assert.equal(step('x').need, 'REST APIs');
  assert.deepEqual(checked({ ...GOOD, tips: ['Add a short bullet stating you used Git for version control in your projects.', 'If you used any AI coding assistants, mention them.'] }, RESUME).tips, ['If you used any AI coding assistants, mention them.']);
});

test('advice from the third model that takes things for granted is dropped', () => {
  const tips = ['Expand your bus tracking app description to mention the API it called, the architecture pattern you used, and how you handled loading or error states.', 'Mention DSA practice briefly, such as a LeetCode count.', 'If you used any AI coding tool while building your projects, add one line about it.'];
  assert.deepEqual(checked({ ...GOOD, tips }, RESUME).tips, [tips[2]]);
  const step = 'Expand your queue service with a REST API.';
  assert.equal(checked({ ...GOOD, gaps: [{ need: 'REST APIs', must: true, step }] }, RESUME).gaps[0].step, step);
});

test('what a resume cannot show is not called missing', () => {
  const needs = (list) => checked({ ...GOOD, gaps: list.map((need) => ({ need, must: true, step: 'Practise it.' })) }, RESUME).gaps.map((g) => g.need);
  // The first two are what the real model wrote.
  assert.deepEqual(needs(['Clear written English communication', 'Commit to a full 12‑month internship term', 'Able to relocate', 'Willingness to learn']), []);
  const real = ['Git commits and branching', 'REST APIs', 'High availability systems', 'Fluent Japanese', 'Communication protocols (SPI, I2C)', '6 months of Python experience', 'Eager loading in ORMs'];
  for (const need of real) assert.deepEqual(needs([need]), [need]);
});

test('unsupported praise is not shown, and ordinary numbers are kept', () => {
  assert.equal(checked({ ...GOOD, verdict: 'perfect' }, RESUME), null);
  assert.equal(checked({ ...GOOD, eligibility: 'It is for 2026 graduates.' }, RESUME).verdict, 'stretch');
  assert.equal(checked(null, RESUME), null);
  assert.equal(checked({ ...GOOD, tips: ['Same', 'Same'] }, RESUME).tips.length, 1);
  for (const keep of ['2023 - 2027', 'CGPA 8.45, 92.6%', '10,000 users', 'Jan 2024 to Mar 2025']) assert.equal(withoutContacts(keep), keep);
  for (const drop of ['9876543210', '+91-98765-43210', '(+91) 98765 43210', '098765 43210']) assert.match(withoutContacts(drop), /phone/);
});

const PAGE = `Requirements
Strong knowledge of data structures and REST APIs
Proficiency in Go, Python, or another programming language
Good to have
Docker and Kafka`;
/** What a student sees after the fixed rules looked at the answer of the AI. */
const settled = (answer, page = PAGE, resume = RESUME) => {
  const job = readJob(page, 'Backend Intern');
  return settle(checked({ ...GOOD, matches: [{ need: 'Go', quote: 'Built a queue service in Go' }], gaps: [], ...answer }, resume), job, compare(job, resume), resume);
};
const gap = (need, must = true, step = 'Practise it every week.') => ({ need, must, step });

test('nothing the resume shows is called missing', () => {
  const needs = (list) => settled({ gaps: list.map((n) => gap(n, false)) }).gaps.filter((g) => !g.must).map((g) => g.need);
  assert.deepEqual(needs(['Go programming language', 'Basic knowledge of SQL', 'Go or Python', 'Proficiency in Golang']), []);
  // This job takes any one of the two.
  assert.deepEqual(needs(['Go and Python']), []);
  for (const real of ['Advanced SQL tuning', 'Docker', 'Go and Docker', 'Docker/Linux containers', 'Talking to customers']) assert.deepEqual(needs([real]), [real]);
});

test('a skill that is only welcome is not called required, and required ones come first', () => {
  const { gaps } = settled({ gaps: [gap('Kafka'), gap('Docker', true), gap('Data structures', false), gap('REST APIs')] });
  assert.deepEqual(gaps.map((g) => [g.need, g.must]), [['REST APIs', true], ['Kafka', false], ['Docker', false], ['Data structures', false]]);
});

test('a required skill the AI left out is added, with something to do', () => {
  const { gaps, verdict, summary } = settled({ gaps: [gap('Docker', false)] });
  assert.deepEqual(gaps.map((g) => g.need), ['Data structures and algorithms', 'REST APIs', 'Docker']);
  assert.ok(gaps.every((g) => g.step.length > 15));
  assert.equal(verdict, 'possible');
  assert.match(summary, /2 things it requires/);
  assert.ok(settled({ gaps: ['A', 'B', 'C', 'D', 'E'].map((n) => gap(`Something ${n}`, false)) }).gaps.slice(0, 2).every((g) => g.must));
  // Named by the AI as shown, so not added again.
  assert.deepEqual(settled({ matches: [{ need: 'REST APIs and data structures', quote: 'Built a queue service in Go' }] }).gaps, []);
});

test('general advice is replaced by a step for that skill', () => {
  const step = (need, resume) => settled({ gaps: [gap(need, false, 'Mention that you used it.')] }, PAGE, resume).gaps.find((g) => g.need === need).step;
  assert.match(step('Kubernetes'), /beginner course on Kubernetes/);
  assert.match(step('Java'), /^You know Go, which is close\. Learn how Java differs/);
  assert.match(step('Talking to customers'), /^If you have done this/);
});

test('one line is not shown twice for the same skill, and a degree comes last', () => {
  // As the real model answered.
  const quote = 'Won a college hackathon with a bus tracking app written in Kotlin';
  const { matches } = settled({ matches: [{ need: 'Final-year student (2027)', quote: 'graduating 2027' }, { need: 'Mobile app built with Kotlin', quote }, { need: 'Kotlin experience', quote }, { need: 'SQL', quote: 'SQL' }] });
  assert.deepEqual(matches.map((m) => m.need), ['Mobile app built with Kotlin', 'SQL', 'Final-year student (2027)']);
});

test('the AI sees what a long job requires, however late the page says it', async () => {
  const page = `About Acme\n${'Acme is proud of its long story and its many offices. '.repeat(16)}\n`.repeat(12) + 'What do you need to bring:\nStrong Rust programming skills\nGood to have\nTerraform\nOur benefits\n' + 'Lunch and a gym in every office. '.repeat(30);
  assert.ok(page.length > 10_000);
  const user = await userOf('j@example.org');
  await aiFit(db, user, { ...good, job: page }, '1.1.1.6');
  const sent = asked[0].body.messages[1].content;
  assert.match(sent, /What do you need to bring:\nStrong Rust programming skills\nGood to have\nTerraform/);
  assert.ok(sent.length < 6000 + RESUME.length + 200);
  assert.equal(essentials(PAGE, 9000), PAGE);
  assert.ok(essentials('One line without any end. '.repeat(900), 5000).length <= 5000);
  assert.ok(essentials('One line without any end. '.repeat(900), 5000).length > 500);
});
