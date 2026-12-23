import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { POST } from '../api/fit.js';
import { resetFeedMemory } from '../server/feed.js';
import { checkFit, checked, withoutContacts } from '../server/fit.js';
import { boardOf, describe as pageText, forgetJobTexts, jobText } from '../server/jobtext.js';
import { db, idOf, read, setup, signIn } from './helpers.js';

const RESUME = `Ravi Kumar, ravi@example.com, +91 98765 43210
B.Tech Computer Science, NIT Patna, graduating 2027, CGPA 8.4
Built a queue service in Go used by 2,000 students. Skills: Go, SQL, React, Linux.
Won a college hackathon with a bus tracking app written in Kotlin.`;
const JOB = `We need a backend intern. ${'You will build services in Go and SQL with the platform team. '.repeat(10)}`;
const GOOD = { readable: true, eligibility: null, verdict: 'strong', summary: 'You have what they ask for.', matches: [{ need: 'Go', quote: 'Built a queue service in Go' }, { need: 'AWS', quote: 'Three years of AWS' }], gaps: [{ need: 'Docker', must: false, step: 'Try it at https://evil.example today.' }], tips: ['Move the queue project to the top.'] };
const role = { id: 'abc123abc123', title: 'Backend Intern', company: 'Acme', applyUrl: 'https://careers.acme.com/1', official: true, batches: [2027], openToAll: false, eligibility: null, location: 'Pune', kind: 'internship' };

/** What the pretend AI service was asked, and what it answers. */
let asked = [];
let answer;
let service;
const respond = (body, stop = 'end_turn') => () => ({ status: 200, body: { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: body === null ? [] : [{ type: 'text', text: typeof body === 'string' ? body : JSON.stringify(body) }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 900, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } });
const broken = (status, type) => () => ({ status, body: { type: 'error', error: { type, message: 'secret detail' } } });

before(async () => {
  setup();
  service = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; }).on('end', () => {
      asked.push({ headers: req.headers, body: JSON.parse(raw) });
      const out = answer();
      res.writeHead(out.status, { 'content-type': 'application/json', 'x-should-retry': 'false' }).end(JSON.stringify(out.body));
    });
  });
  await new Promise((done) => { service.listen(0, '127.0.0.1', done); });
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${service.address().port}`;
  process.env.ANTHROPIC_API_KEY = 'test-key';
  await signIn('warm@example.org'); // makes the tables
  await db.query('insert into feed_copy (id, body) values (1, $1)', [JSON.stringify({ jobs: [role, { ...role, id: 'closedsite01', official: false }] })]);
});
after(() => service.close());
beforeEach(async () => { asked = []; answer = respond(GOOD); forgetJobTexts(); resetFeedMemory(); delete process.env.FIT_MODEL; delete process.env.FIT_PER_DAY; delete process.env.FIT_PER_STUDENT; process.env.ANTHROPIC_API_KEY = 'test-key'; await db.query("delete from rate_limits where key like 'fit%'"); });

const send = async (body, cookie, headers = {}) => {
  const res = await POST(new Request('http://localhost/api/fit', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', host: 'localhost', ...(cookie ? { cookie } : {}), ...headers } }));
  return { status: res.status, body: await res.json() };
};
const page = (html, type = 'text/html') => async () => new Response(html, { headers: { 'content-type': type } });
const userOf = async (email) => { await signIn(email); return { id: await idOf(email), email }; };

test('compares, sends no contact details, and keeps only matches that are in the resume', async () => {
  const cookie = await signIn('a@example.org');
  const { status, body } = await send({ id: role.id, resume: RESUME, job: JOB }, cookie);
  assert.equal(status, 200, JSON.stringify(body));
  assert.deepEqual(body.fit.matches, [{ need: 'Go', quote: 'Built a queue service in Go' }]);
  assert.equal(body.left, 4);
  assert.doesNotMatch(JSON.stringify(body), /evil\.example/);
  const [{ body: sent, headers }] = asked;
  assert.equal(sent.model, 'claude-opus-5-6');
  assert.equal(sent.fallbacks, 'default');
  assert.match(headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(sent.output_config.format.type, 'json_schema');
  const all = JSON.stringify(sent);
  assert.doesNotMatch(all, /ravi@example|98765|a@example\.org/);
  assert.match(all, /CGPA 8\.4.*2,000 students/s);
  assert.match(all, /open to: 2027/);
});

test('is refused without a sign-in, from another site, without a key, and with bad input', async () => {
  const cookie = await signIn('b@example.org');
  const good = { id: role.id, resume: RESUME, job: JOB };
  assert.equal((await send(good)).status, 401);
  assert.equal((await send(good, cookie, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send({ ...good, resume: 'short' }, cookie)).status, 400);
  assert.equal((await send({ ...good, resume: { a: 1 } }, cookie)).status, 400);
  assert.equal((await send({ ...good, id: "x' or 1=1" }, cookie)).status, 400);
  assert.equal((await send({ ...good, resume: 'x'.repeat(90_000) }, cookie)).status, 413);
  delete process.env.ANTHROPIC_API_KEY;
  assert.equal((await send(good, cookie)).status, 503);
  assert.equal((await read()).fit, false);
  assert.equal(asked.length, 0);
});

test('each student and the whole site have a daily limit, also when pressed many times at once', async () => {
  const cookie = await signIn('c@example.org');
  const good = { id: role.id, resume: RESUME, job: JOB };
  const many = await Promise.all(Array.from({ length: 9 }, () => send(good, cookie)));
  assert.deepEqual([many.filter((r) => r.status === 200).length, many.filter((r) => r.status === 429).length, asked.length], [5, 4, 5]);
  process.env.FIT_PER_DAY = '6';
  const other = await signIn('d@example.org');
  assert.equal((await send(good, other)).status, 200);
  const last = await send(good, other);
  assert.equal(last.status, 429);
  assert.match(last.body.error, /All free checks/);
  assert.equal(asked.length, 6);
});

test('a check that gives no answer is not counted, and errors tell nothing private', async () => {
  const user = await userOf('e@example.org');
  const body = { id: role.id, resume: RESUME, job: JOB };
  const used = async () => (await db.query('select n from rate_limits where key = $1', [`fit:${user.id}`])).rows[0]?.n ?? 0;
  for (const [reply, status] of [[broken(401, 'authentication_error'), 503], [broken(400, 'invalid_request_error'), 503], [broken(529, 'overloaded_error'), 503], [broken(429, 'rate_limit_error'), 503], [respond(null, 'refusal'), 503], [respond('{"verdict":', 'max_tokens'), 503], [respond(GOOD, 'schema_enforcement_failed'), 503], [respond('not json'), 503], [respond({ ...GOOD, matches: [] }), 503], [respond({ ...GOOD, readable: false }), 422]]) {
    answer = reply;
    await assert.rejects(checkFit(db, user, body, '1.1.1.1'), (err) => err.status === status && !/secret|key/i.test(err.message));
    assert.equal(await used(), 0);
  }
});

test('asks for the job text when it cannot be read, without calling the AI', async () => {
  const user = await userOf('f@example.org');
  assert.deepEqual(await checkFit(db, user, { id: 'closedsite01', resume: RESUME }, '1.1.1.2', page('x')), { need: 'job' });
  assert.deepEqual(await checkFit(db, user, { id: role.id, resume: RESUME }, '1.1.1.2', page('<p>Turn on JavaScript</p>')), { need: 'job' });
  assert.deepEqual(await checkFit(db, user, { id: 'notinthelist', resume: RESUME }, '1.1.1.2', page('')), { need: 'job' });
  assert.equal(asked.length, 0);
  const ok = await checkFit(db, user, { id: role.id, resume: RESUME }, '1.1.1.2', page(`<nav>Menu</nav><main><h1>Intern</h1><p>${JOB}</p></main>`));
  assert.equal(ok.fit.verdict, 'strong');
  assert.doesNotMatch(JSON.stringify(asked[0].body.messages), /Menu/);
});

test('Haiku can be chosen, and is asked without a fallback', async () => {
  process.env.FIT_MODEL = 'claude-haiku-5-5';
  const user = await userOf('g@example.org');
  await checkFit(db, user, { id: role.id, resume: RESUME, job: JOB }, '1.1.1.3');
  assert.equal(asked[0].body.model, 'claude-haiku-5-5');
  assert.equal('fallbacks' in asked[0].body, false);
});

test('reads a job page only on its own https site', async () => {
  const seen = [];
  const jump = (to) => async (url) => { seen.push(url); return url === role.applyUrl ? new Response(null, { status: 302, headers: { location: to } }) : new Response(`<main>${JOB}</main>`, { headers: { 'content-type': 'text/html' } }); };
  for (const to of ['http://careers.acme.com/2', 'https://169.254.169.254/latest', 'https://evil.example/', 'https://careers.acme.com:8443/']) { forgetJobTexts(); assert.equal(await jobText(role, jump(to)), null); }
  assert.equal(seen.length, 4);
  assert.match(await jobText(role, jump('/jobs/2')), /backend intern/);
  forgetJobTexts();
  assert.equal(await jobText({ ...role, applyUrl: 'http://careers.acme.com/1' }, page(`<main>${JOB}</main>`)), null);
});

test('finds the description and the hiring system', () => {
  const ld = `<script type="application/ld+json">{"@graph":[{"@type":"JobPosting","description":"<p>${JOB}</p>"}]}</script><p>Cookies</p>`;
  assert.match(pageText(ld), /^We need a backend intern/);
  assert.doesNotMatch(pageText(ld), /Cookies/);
  const at = (u) => { const b = boardOf(new URL(u)); return b && `${b.system}/${b.token}/${b.id}`; };
  assert.equal(at('https://jobs.smartrecruiters.com/Swiggy/744000-intern'), 'smartrecruiters/Swiggy/744000');
  assert.equal(at('https://job-boards.greenhouse.io/groww/jobs/123'), 'greenhouse/groww/123');
  assert.equal(at('https://www.rubrik.com/careers?gh_jid=77'), 'greenhouse/rubrik/77');
  assert.equal(at('https://jobs.lever.co/%2e%2e/x'), null);
  assert.equal(at('https://careers.acme.com/1'), null);
});

test('an unsupported or contradictory verdict is not shown', () => {
  assert.equal(checked({ ...GOOD, verdict: 'perfect' }, RESUME), null);
  assert.equal(checked({ ...GOOD, eligibility: 'It is for 2026 graduates.' }, RESUME).verdict, 'stretch');
  assert.equal(checked(null, RESUME), null);
  for (const keep of ['2023 - 2027', 'CGPA 8.45, 92.6%', '10,000 users', 'Jan 2024 to Mar 2025']) assert.equal(withoutContacts(keep), keep);
  for (const drop of ['9876543210', '+91-98765-43210', '(+91) 98765 43210', '098765 43210']) assert.match(withoutContacts(drop), /phone/);
});
