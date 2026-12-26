import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { before, beforeEach, test } from 'node:test';
import vm from 'node:vm';
import { worker } from '../dev/offline-plugin.js';
import { GET } from '../api/fit.js';
import { allNeeds, jobNeeds, readNeeds } from '../server/fit.js';
import { forgetJobTexts } from '../server/jobtext.js';
import { announce, forMatch, setSender } from '../server/push.js';
import { POST as push } from '../api/push.js';
import { compare, profileOf, readJob } from '../shared/fit.js';
import { isGood, rate } from '../shared/rate.js';
import { db, setup, signIn } from './helpers.js';

const RESUME = 'Ravi Kumar\nEducation\nB.Tech Computer Science, 2023 - 2027, CGPA 8.4\nSkills\nLanguages: Java, Python, SQL\nTools: React, Docker, Git';
const page = (skills) => `<main>Requirements\n${skills}\n${'We care about people and good work. '.repeat(14)}</main>`;
const role = (id, over = {}) => ({ id, title: 'SDE Intern', company: 'Acme', companySlug: 'acme', kind: 'internship', pay: null, batches: [2027], openToAll: false, official: true, applyUrl: `https://careers.acme.com/${id}`, firstPostedAt: new Date().toISOString(), ...over });
const web = (pages, seen = []) => async (url) => { seen.push(url); const hit = pages[url.split('/').pop()]; return hit ? new Response(hit, { headers: { 'content-type': 'text/html' } }) : new Response(null, { status: 404 }); };

before(async () => { process.env.AUTH_SECRET = 'test-secret-test-secret-test-secret'; setup(); await signIn('warm@example.org'); });
beforeEach(async () => { forgetJobTexts(); await db.query('delete from needs'); });

test('the list and the full check always give the same answer', () => {
  const me = profileOf(RESUME);
  assert.deepEqual([me.year, me.cgpa, me.phd], [2027, 8.4, false]);
  for (const [text, batches] of [['Java, Python and SQL', [2027]], ['Java, Rust and Kafka', []], ['Java', [2026]], ['', []], ['CGPA 9 and above\nJava, SQL, Python', []]]) {
    const job = readJob(`Requirements\n${text}`, 'Intern');
    const full = compare(job, RESUME, batches);
    const short = rate(job, me, batches);
    assert.deepEqual([short.verdict, short.have, short.of], [full.verdict, full.matches.length, job.needs.length], text);
  }
});

test('only a real match is put in front of a student', () => {
  const me = profileOf(RESUME);
  const good = (text, batches = [2027]) => isGood(rate(readJob(`Requirements\n${text}`, 'Intern'), me, batches));
  assert.equal(good('Java, Python and SQL'), true);
  assert.equal(good('Java'), false, 'one skill says too little');
  assert.equal(good('Rust, Kafka and Scala'), false);
  assert.equal(good('Java, Python and SQL', [2026]), false, 'another batch');
});

test('openings are read once, the newest first, and a page that fails later keeps its answer', async () => {
  const jobs = [...Array(14)].map((_, i) => role(`role${String(i).padStart(3, '0')}`));
  const seen = [];
  const pages = Object.fromEntries(jobs.map((j) => [j.id, page('Java, Python and SQL')]));
  delete pages.role001;
  const [a, b] = await Promise.all([readNeeds(db, [role('contest1', { kind: 'challenge' }), ...jobs], web(pages, seen)), readNeeds(db, jobs, web(pages, seen))]);
  assert.equal(a + b, 14, 'two servers share the work');
  assert.equal(new Set(seen).size, seen.length, 'no page is read twice');
  assert.ok(!seen.some((u) => u.includes('contest1')));
  const all = await allNeeds(db);
  assert.equal(Object.keys(all).length, 13);
  assert.deepEqual(all.role000.needs.map((n) => n.any[0]).sort(), ['Java', 'Python', 'SQL']);
  assert.equal(await readNeeds(db, jobs, web({}, [])), 0, 'nothing is due');
  forgetJobTexts();
  await db.query("update needs set tried_at = now() - interval '4 days'");
  assert.equal(await readNeeds(db, jobs.slice(0, 2), web({})), 2);
  assert.ok((await allNeeds(db)).role000, 'kept');
});

test('one role is answered from what is kept, and the list holds nothing about a visitor', async () => {
  await readNeeds(db, [role('role000')], web({ role000: page('Java and SQL') }));
  const { job } = await jobNeeds(db, 'role000', '1.1.1.1', async () => { throw new Error('not asked'); });
  assert.equal(job.needs.length, 2);
  const res = await GET(new Request('http://localhost/api/fit?all=1'));
  assert.match(res.headers.get('cache-control'), /^public/);
  assert.equal(res.headers.get('set-cookie'), null);
  assert.deepEqual(Object.keys((await res.json()).needs), ['role000']);
});

/** The service worker's push handler, with a resume's skills on the device or without. */
async function shown(news, me) {
  const on = {};
  const out = [];
  const self = { addEventListener: (type, fn) => { on[type] = fn; }, location: { origin: 'https://site.example' }, navigator: {}, registration: { showNotification: async (title, o) => { out.push({ title, body: o.body, url: o.data.url }); } } };
  vm.runInNewContext(worker(), { self, URL, caches: { match: async (key, { cacheName }) => (me && key === '/me' && cacheName === 'me-1' ? Response.json(me) : undefined) } });
  let wait;
  on.push({ data: { json: () => news }, waitUntil: (p) => { wait = p; } });
  await wait;
  return out[0];
}

test('an alert says how well the role fits, and only the device knows it', async () => {
  const ec = createECDH('prime256v1');
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/fit', keys: { p256dh: ec.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') }, batch: 2027 };
  assert.equal((await push(new Request('http://localhost/api/push?op=save', { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost' }, body: JSON.stringify(sub) }))).status, 200);
  const day = Date.parse('2026-12-23T08:00:00Z');
  await announce(db, [role('first')], day);
  const sent = [];
  setSender(async (_s, payload) => { sent.push(payload); return 201; });
  const tell = async (jobs, pages) => { await db.query("update push_subs set told_at = now() - interval '1 hour'"); await db.query("update seen_roles set first_seen = now() - interval '9 days'"); await readNeeds(db, jobs, web(pages)); await announce(db, jobs, day); return JSON.parse(sent.at(-1)); };
  const me = profileOf(RESUME);

  const one = await tell([role('new001', { pay: '₹50,000 a month' })], { new001: page('Java, Python and SQL') });
  assert.deepEqual(await shown(one, me), { title: 'SDE Intern at Acme', body: 'Strong fit for you: 3 of 3 skills · ₹50,000 a month', url: '/?role=new001' });
  assert.equal((await shown(one, null)).body, '₹50,000 a month · Posted just now', 'no resume, the usual words');
  assert.equal((await shown(one, { skills: 'broken' })).title, 'SDE Intern at Acme', 'an alert is always shown');

  const many = await tell([role('new002', { title: 'Rust Intern' }), role('new003', { title: 'Java Intern' })], { new002: page('Rust, Kafka and Scala'), new003: page('Java, Python and SQL') });
  assert.deepEqual(await shown(many, me), { title: '2 new roles for the batch of 2027, 1 may suit you', body: 'Java Intern at Acme. Strong fit for you: 3 of 3 skills.', url: '/' });
});

test('an alert stays small enough to be delivered', () => {
  const job = readJob('Requirements\nJava, Python, SQL, Docker, Kubernetes, React, Angular, Kafka, Linux, Git, MongoDB, Redis', 'Intern');
  const list = forMatch([...Array(50)].map((_, i) => ({ id: `r${i}`, title: 'भूमिका '.repeat(40), company: 'Acme', pay: null, open: [2027], job })));
  assert.ok(list.length > 0 && Buffer.byteLength(JSON.stringify(list)) < 3000);
});
