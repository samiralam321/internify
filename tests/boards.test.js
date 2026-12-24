import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { batchesAsked, boardJobs, readBoard, refreshBoards, suitsStudents, yearsAsked } from '../server/boards.js';
import { database } from '../server/db.js';
import { getFeed, resetFeedMemory, withListed } from '../server/feed.js';
import { checkOpenings, closedIds, isClosed } from '../server/openings.js';
import { db, setup } from './helpers.js';

before(async () => { setup(); await database(); });
beforeEach(async () => { await db.query('delete from boards'); await db.query('delete from openings'); resetFeedMemory(); });

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
const board = { key: 'greenhouse/acme', system: 'greenhouse', token: 'acme', name: 'Acme', site: 'acme.com' };
const now = Date.now();
const day = (n) => new Date(now - n * 86_400_000).toISOString();
const gh = (id, title, place = 'Bengaluru, India', days = 1) => ({ id, title, location: { name: place }, absolute_url: `https://job-boards.greenhouse.io/acme/jobs/${id}`, first_published: day(days) });
/** A pretend Greenhouse: `jobs` can be changed between reads. */
const server = (state) => async (url) => {
  state.calls = [...(state.calls ?? []), String(url)];
  if (state.down) throw new Error('offline');
  const id = /jobs\/(\d+)$/.exec(String(url))?.[1];
  return id ? json({ content: state.text?.[id] ?? '' }) : json({ jobs: state.jobs });
};
const later = () => db.query("update boards set tried_at = now() - interval '1 hour'");

test('only roles a student or fresh graduate can get are kept', () => {
  assert.ok(suitsStudents('Software Engineering Intern', '3+ years of experience is a plus'));
  assert.ok(suitsStudents('Graduate Engineer Trainee', ''));
  assert.ok(suitsStudents('Software Engineer', '0-2 years of experience in backend development'));
  assert.ok(!suitsStudents('Software Engineer', '3 to 5 years of experience'));
  assert.ok(!suitsStudents('Software Engineer', 'Build things people love.'));
  assert.ok(!suitsStudents('Junior Developer', 'At least 2 years of professional experience'));
  assert.ok(!suitsStudents('Staff Engineer 1', '0-1 years of experience'));
  assert.ok(!suitsStudents('Campus Recruiter', '0-1 years of experience'));
  assert.ok(!suitsStudents('Internal Audit Manager', ''));
});

test('experience and batches are read from the description', () => {
  assert.equal(yearsAsked('We are a 20 year old company. You bring 2 – 4 yrs of experience.'), 2);
  assert.equal(yearsAsked('Founded 12 years ago.'), null);
  assert.deepEqual(batchesAsked('Founded in 2021.\nFor students graduating in 2027 or 2028.\nApply').years, [2027, 2028]);
  assert.deepEqual(batchesAsked('Our 2026 revenue grew.').years, []);
});

test('a company’s list is followed: new, changed and removed roles', async () => {
  const state = { jobs: [gh(1000001, 'SDE Intern'), gh(1000002, 'Software Engineer'), gh(1000003, 'Design Intern', 'London, UK'), gh(1000004, 'Senior Engineer')], text: { 1000001: '&lt;p&gt;Batch of 2027 only&lt;/p&gt;', 1000002: '5+ years of experience' } };
  const f = server(state);
  assert.deepEqual(await refreshBoards(db, f, [board]), { due: 1, read: 1 });
  let [job, ...rest] = await boardJobs(db, [board]);
  assert.equal(rest.length, 0);
  assert.deepEqual([job.title, job.company, job.kind, job.location, job.batches, job.official], ['SDE Intern', 'Acme', 'internship', 'Bengaluru', [2027], true]);
  // Not its turn again yet.
  assert.equal((await refreshBoards(db, f, [board])).due, 0);

  state.calls = []; await later();
  state.jobs[0] = gh(1000001, 'SDE Intern', 'Pune, India');
  await refreshBoards(db, f, [board]);
  assert.equal(state.calls.length, 1, 'descriptions already read are not read again');
  [job] = await boardJobs(db, [board]);
  assert.equal(job.location, 'Pune');

  await later(); state.down = true;
  await refreshBoards(db, f, [board]);
  assert.equal((await boardJobs(db, [board])).length, 1, 'a company that cannot be read keeps its roles for a while');

  await later(); state.down = false; state.jobs = [];
  await refreshBoards(db, f, [board]);
  assert.equal((await boardJobs(db, [board])).length, 0, 'a role the company removed is gone');
});

test('unsafe addresses in a list are ignored', async () => {
  const bad = { ...gh(1000009, 'SDE Intern'), absolute_url: 'javascript:alert(1)' };
  assert.equal((await readBoard(board, null, server({ jobs: [bad] }))).jobs.length, 0);
});

test('listed roles join the feed once, and never replace a fuller post', async () => {
  const f = server({ jobs: [gh(1000001, 'SDE Intern'), gh(1000005, 'Data Intern', 'Pune, India', 120), gh(1000006, 'ML Intern')], text: { 1000001: 'Class of 2027' } });
  await refreshBoards(db, f, [board]);
  const listed = await boardJobs(db, [board]);
  const post = { ...listed[0], id: 'x-1', title: 'Software Intern', companySlug: 'acme', batches: [], pay: '₹50k', applyUrl: 'https://acme.com/careers?gh_jid=1000001', listed: undefined };
  const out = withListed([post], listed, now);
  assert.deepEqual(out.map((j) => j.title).sort(), ['ML Intern', 'Software Intern'], 'no repeat, and nothing older than 90 days');
  const kept = out.find((j) => j.pay);
  assert.deepEqual(kept.batches, [2027]);
  const page = `<div class="site_widget_message_wrap"><div data-post="demo/9"><div class="js-message_text">Nudge Is Hiring For Intern<br/>Link: <a href="https://nudge.keka.com/1">https://nudge.keka.com/1</a></div><time datetime="${day(0)}"></time></div></div>`;
  process.env.FEED_SOURCES = 'https://posts.example/s/demo';
  const read = async (url) => new Response(String(url).includes('before') ? '' : page);
  const feed = await getFeed({ now, fetcher: read, more: () => boardJobs(db, [board]) });
  assert.equal(feed.jobs.length, 3);
  assert.ok(feed.jobs.every((j) => !('listed' in j) && !('source' in j) && /^[0-9a-f]{12}$/.test(j.id)));
  resetFeedMemory();
  assert.equal((await getFeed({ now, fetcher: read, more: async () => { throw new Error('db down'); } })).jobs.length, 1);
});

test('closed openings are told apart from sites that will not say', async () => {
  const ask = (applyUrl, res, official = true) => isClosed({ id: 'a', applyUrl, official }, async () => res);
  const to = (location) => new Response(null, { status: 302, headers: { location } });
  assert.equal(await ask('https://acme.com/job/1', new Response('', { status: 404 })), true);
  assert.equal(await ask('https://acme.com/job/1', new Response('', { status: 410 })), true);
  assert.equal(await ask('https://acme.com/job/1', to('/careers/job-not-found/1')), true);
  assert.equal(await ask('https://acme.com/job/1', to('/en/job/1')), null);
  assert.equal(await ask('https://acme.com/job/1', new Response('', { status: 403 })), null);
  assert.equal(await ask('https://acme.com/job/1', new Response('', { status: 429 })), null);
  assert.equal(await ask('https://acme.com/job/1', new Response('ok')), false);
  assert.equal(await ask('https://www.google.com/about/careers/1', new Response('<h2>Job not found.</h2>')), true);
  assert.equal(await ask('https://job-boards.greenhouse.io/acme/jobs/1000001', to('https://job-boards.greenhouse.io/acme?error=true')), true);
});

test('the checker never visits an address that is not the employer’s', async () => {
  const never = async () => { throw new Error('must not be called'); };
  let calls = 0;
  const count = async () => { calls += 1; return never(); };
  for (const [applyUrl, official] of [['https://unknown.example/1', false], ['http://acme.com/1', true], ['https://acme.com:8443/1', true], ['https://user@acme.com/1', true]]) {
    assert.equal(await isClosed({ id: 'a', applyUrl, official }, count), null);
  }
  assert.equal(calls, 0);
});

test('a role is hidden only after two checks agree, and returns if it reopens', async () => {
  const jobs = [{ id: 'aaa', applyUrl: 'https://acme.com/job/1', official: true }];
  let status = 404;
  const f = async () => new Response('', { status });
  const wait = () => db.query("update openings set checked_at = now() - interval '4 hours'");
  assert.equal(await checkOpenings(db, jobs, f), 1);
  assert.equal((await closedIds(db, ['aaa'])).size, 0);
  assert.equal(await checkOpenings(db, jobs, f), 0, 'not asked again at once');
  await wait(); await checkOpenings(db, jobs, f);
  assert.ok((await closedIds(db, ['aaa'])).has('aaa'));
  status = 403; await wait(); await checkOpenings(db, jobs, f);
  assert.ok((await closedIds(db, ['aaa'])).has('aaa'), 'no answer changes nothing');
  status = 200; await wait(); await checkOpenings(db, jobs, f);
  assert.equal((await closedIds(db, ['aaa'])).size, 0);
});
