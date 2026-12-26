import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { before, beforeEach, test } from 'node:test';
import * as webpush from 'web-push';
import { GET as logo } from '../api/logo.js';
import { GET as pushKey, POST as push } from '../api/push.js';
import { database } from '../server/db.js';
import { findLogo, picture, siteOf, sizeOf, withLogos } from '../server/logos.js';
import { siteFor } from '../server/sites.js';
import { announce, isNight, keys, setSender, words } from '../server/push.js';
import { isSoftware } from '../server/software.js';
import { setIconFinder } from '../server/referrals.js';
import { call, db, employee, idOf, read, setup, signIn } from './helpers.js';

const SECRET = 'test-secret-test-secret-test-secret';
const png = (side = 128) => { const b = Buffer.alloc(100); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(side, 16); b.writeUInt32BE(side, 20); return b; };
const role = (over = {}) => ({ id: 'r1', title: 'SDE Intern', company: 'Acme Labs', companySlug: 'acme-labs', applyUrl: 'https://careers.acmelabs.com/1', applyHost: 'careers.acmelabs.com', official: true, pay: null, batches: [2027], openToAll: false, firstPostedAt: new Date().toISOString(), ...over });
/** A pretend internet: address part -> body. Everything else is 404. */
const web = (pages, asked = []) => async (url) => {
  asked.push(String(url));
  const hit = Object.entries(pages).find(([k]) => String(url).includes(k));
  return hit ? new Response(hit[1]) : new Response(null, { status: 404 });
};

before(async () => { process.env.AUTH_SECRET = SECRET; setup(); await database(); setIconFinder(async () => ({ type: 'image/png', body: png() })); });
beforeEach(() => setSender(async () => 201));

test('a company’s own site gives its logo, and only fixed hosts are contacted', async () => {
  const asked = [];
  assert.equal((await findLogo(role(), web({ 'gstatic.com': png() }, asked))).type, 'image/png');
  assert.match(asked[0], /^https:\/\/t3\.gstatic\.com\/.*url=https:\/\/acmelabs\.com&/);
  assert.equal(siteOf('jobs.acme.co.in'), 'acme.co.in');
  const all = [];
  for (const applyUrl of ['https://169.254.169.254/latest', 'https://localhost/x', 'https://evil.example/logo.png'])
    await findLogo(role({ applyUrl, applyHost: new URL(applyUrl).hostname }), web({}, all));
  assert.ok(all.length && all.every((u) => /^https:\/\/(t3\.gstatic\.com|icons\.duckduckgo\.com|query\.wikidata\.org)\//.test(u)), all.join('\n'));
});

test('a name alone never gives a logo', async () => {
  const form = { applyUrl: 'https://docs.google.com/forms/1', applyHost: 'docs.google.com', official: false };
  const asked = [];
  assert.equal(await findLogo(role({ company: 'Nudgely', companySlug: 'nudgely', ...form }), web({ http: png() }, asked)), null);
  assert.deepEqual(asked, []);
  assert.ok(await findLogo(role({ company: '🚀 Boeing India Pvt. Ltd.', companySlug: 'boeing', ...form }), web({ 'url=https://boeing.com&': png() })), 'a company in the checked list');
  assert.equal(siteFor('Hero MotoCorp Limited'), 'heromotocorp.com');
  assert.equal(siteFor('Société Générale (SG)'), 'societegenerale.com');
  assert.equal(siteFor('Tata Technologies'), 'tatatechnologies.com');
  assert.equal(siteFor('Targeted Labs'), null);
});

test('Wikidata counts only when website and name both match', async () => {
  const form = role({ company: 'Boeing', companySlug: 'boeing', applyUrl: 'https://docs.google.com/forms/1', applyHost: 'docs.google.com', official: false });
  const answer = (name) => JSON.stringify({ results: { bindings: [{ name: { value: name }, logo: { value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Boeing%20full%20logo.svg' } }] } });
  const asked = [];
  assert.ok(await findLogo(form, web({ 'query.wikidata.org': answer('Boeing'), 'upload.wikimedia.org': png() }, asked)));
  assert.equal(asked.at(-1), 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4f/Boeing_full_logo.svg/500px-Boeing_full_logo.svg.png');
  assert.equal(await findLogo(form, web({ 'query.wikidata.org': answer('Boeing Store'), 'upload.wikimedia.org': png() })), null);
});

test('a logo saved under older rules is proved again before it is shown', async () => {
  const old = role({ company: 'Guess Co', companySlug: 'guess-co', applyUrl: 'https://docs.google.com/forms/1', applyHost: 'docs.google.com', official: false });
  await db.query("insert into logos (slug, type, body, version, rules) values ('guess-co', 'image/png', $1, 'aaaaaaaaaa', 1)", [png()]);
  assert.equal((await withLogos([old], db, web({})))[0].logo, null);
  assert.equal((await db.query("select body from logos where slug = 'guess-co'")).rows[0].body, null);
});

test('a hiring page names the right company, but an agency’s page does not', async () => {
  const lever = role({ applyUrl: 'https://jobs.lever.co/acmelabs/1', applyHost: 'jobs.lever.co' });
  const page = '<a href="x" class="main-header-logo"><img alt="" src="https://lever-client-logos.s3.us-west-2.amazonaws.com/a-1.png"></a>';
  assert.ok(await findLogo(lever, web({ 'jobs.lever.co/acmelabs': page, 'lever-client-logos': png() })));
  assert.equal(await findLogo({ ...lever, applyUrl: 'https://jobs.lever.co/hiringagency/1' }, web({ 'jobs.lever.co': page, 'lever-client-logos': png() })), null);
  const keka = role({ applyUrl: 'https://acmelabs.keka.com/careers/1', applyHost: 'acmelabs.keka.com' });
  const asked = [];
  await findLogo(keka, web({ careerportalinfo: JSON.stringify({ companyWebsite: 'https://www.justacme.com/' }), gstatic: png() }, asked));
  assert.ok(asked.at(-1).includes('url=https://justacme.com&'));
});

test('the sharpest logo wins, and a wide one does not beat a square one', async () => {
  const applyUrl = 'https://jobs.smartrecruiters.com/AcmeLabs/744000165945660-engineer';
  const smart = role({ applyUrl, applyHost: 'jobs.smartrecruiters.com', companySlug: 'dozee', company: 'Acme Labs' });
  const page = '<meta content="https://c.smartrecruiters.com/sr-company-images-prod-aws-dc5/611e7b/aa40-fa_social_logo/300x300?r=s3-eu-central-1&amp;_17">';
  const asked = [];
  const pick = async (small, big) => sizeOf(await findLogo(smart, web({ gstatic: small, 'jobs.smartrecruiters.com/AcmeLabs/744000165945660': page, 'c.smartrecruiters.com': big }, asked)));
  assert.deepEqual(await pick(png(32), png(300)), [300, 300]);
  assert.ok(asked.at(-1).endsWith('?r=s3-eu-central-1&_17'));
  assert.deepEqual(await pick(png(64), Buffer.from('gone')), [64, 64], 'a small one is better than none');
  const wide = png(100); wide.writeUInt32BE(500, 16);
  assert.deepEqual(await pick(png(64), wide), [64, 64]);
  asked.length = 0;
  await pick(png(128), png(300));
  assert.equal(asked.length, 1, 'a sharp one ends the search');
  const green = role({ applyUrl: 'https://job-boards.greenhouse.io/acmelabs/jobs/1', applyHost: 'job-boards.greenhouse.io' });
  const logoAt = 'https://s5-recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/400/a.png';
  assert.ok(await findLogo(green, web({ 'job-boards.greenhouse.io/acmelabs': `<img src="${logoAt}?1">`, 'cdn.greenhouse.io': png() })));
  assert.equal(await findLogo(green, web({ 'job-boards.greenhouse.io/acmelabs': '<img src="https://evil.example/logos/a.png">', evil: png() })), null);
});

test('a Greenhouse logo with unusual letters in its file name is read, and an embedded form names its board', async () => {
  const green = role({ applyUrl: 'http://job-boards.greenhouse.io/embed/job_app?for=acmelabs&token=1', applyHost: 'job-boards.greenhouse.io' });
  const page = '<a href="https://acmelabs.global/" class="logo"><img src="https://s7-recruiting.cdn.greenhouse.io/external_greenhouse_job_boards/logos/400/1/original/Mark_›_Black.png?1"></a>';
  assert.ok(await findLogo(green, web({ 'job-boards.greenhouse.io/acmelabs': page, 'cdn.greenhouse.io': png() })));
  assert.ok(await findLogo(green, web({ 'job-boards.greenhouse.io/acmelabs': page, 'url=https://acmelabs.global&': png() })), 'the website the page links to');
});

test('a company without a logo is looked up again within hours', async () => {
  const lost = role({ company: 'Lost Labs', companySlug: 'lost-labs', applyHost: 'lostlabs.com', applyUrl: 'https://lostlabs.com/1' });
  const later = (hours) => db.query("update logos set checked_at = now() - make_interval(hours => $1) where slug = 'lost-labs'", [hours]);
  const see = async (pages) => { const asked = []; const [j] = await withLogos([lost], db, web(pages, asked)); return [j.logo, asked.length > 0]; };
  await see({});
  await db.query("update logos set checked_at = now() + interval '1 hour' where slug = 'lost-labs'");
  assert.deepEqual(await see({ gstatic: png() }), [null, false]);
  await later(2);
  assert.match((await see({ gstatic: png() }))[0], /lost-labs/);
});

test('many new companies get their logo in the same reading, and a slow one holds up nobody', async () => {
  const names = Array.from({ length: 20 }, (_, i) => `newco${String.fromCharCode(97 + i)}`);
  const jobs = names.map((n) => role({ company: n, companySlug: n, applyHost: `${n}.com`, applyUrl: `https://${n}.com/1` }));
  let open;
  const gate = new Promise((done) => { open = done; });
  const slow = async (url) => { if (String(url).includes('newcoa.com')) await gate; return new Response(png()); };
  let rest;
  const got = await withLogos(jobs, db, slow, { wait: 1500, later: (work) => { rest = work; } });
  assert.equal(got[0].logo, null);
  assert.ok(got.slice(1).every((j) => j.logo?.startsWith(`/api/logo?c=${j.companySlug}&v=`)));
  open();
  await rest;
  assert.match(got[0].logo, /c=newcoa&/, 'added to the same list once it arrives');
});

test('only real pictures are kept', () => {
  assert.equal(picture(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script>${' '.repeat(80)}</svg>`)), null);
  assert.equal(picture(Buffer.from(`<html>${'x'.repeat(200)}</html>`)), null);
  assert.equal(picture(png(16)), null, 'too small to look good');
  assert.equal(picture(Buffer.concat([png(), Buffer.alloc(300_000)])), null, 'too heavy');
  assert.equal(picture(png()).type, 'image/png');
});

test('logos are saved once and served safely from this site', async () => {
  const asked = [];
  const [first, known, contest, form] = await withLogos([role(), role({ company: 'Amazon', companySlug: 'amazon' }),
    role({ company: null, companySlug: null, applyHost: 'unstop.com' }), role({ company: null, companySlug: null, applyHost: 'docs.google.com' })], db, web({ gstatic: png() }, asked));
  assert.match(first.logo, /^\/api\/logo\?c=acme-labs&v=[0-9a-f]{10}$/);
  assert.equal(known.logo, '/logos/c/amazon.svg');
  assert.equal(contest.logo, '/logos/c/unstop.webp');
  assert.equal(form.logo, null, 'a Google form is not from Google');
  assert.equal(asked.length, 1);
  await withLogos([role()], db, web({}, asked));
  assert.equal(asked.length, 1, 'not looked up again');
  const get = (c) => logo(new Request(`http://localhost/api/logo?c=${encodeURIComponent(c)}`));
  const res = await get('acme-labs');
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.match(res.headers.get('content-security-policy'), /sandbox/);
  assert.equal((await res.arrayBuffer()).byteLength, 100);
  assert.equal((await get('nobody')).status, 404);
  assert.equal((await get('../../etc/passwd')).status, 400);
  assert.equal((await withLogos([role()], null))[0].logo, null, 'without a database the list still works');
});

test('an approved company shows its logo on the badge', async () => {
  await employee('a@tiny-startup.dev', { company: 'Tiny Startup' });
  await call('review.decide', { id: await idOf('a@tiny-startup.dev'), approve: true }, await signIn('boss@example.org'));
  assert.match((await read()).referrers.find((r) => r.company === 'Tiny Startup').logo, /^\/api\/logo\?c=tiny-startup/);
});

/* ---------------------------------------------------------------- alerts */

const device = (n) => {
  const ec = createECDH('prime256v1');
  return { endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: ec.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') } };
};
const send = async (op, body, headers = {}) => (await push(new Request(`http://localhost/api/push?op=${op}`, { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost', ...headers }, body: JSON.stringify(body) }))).status;
const day = Date.parse('2026-12-23T08:00:00Z');
const older = () => db.query("update push_subs set told_at = told_at - interval '1 hour'");

test('each batch hears about its own new roles, once', async () => {
  const sent = [];
  setSender(async (s, payload) => { sent.push([s.endpoint.split('/').pop(), JSON.parse(payload)]); return 201; });
  for (const [n, batch] of [['b27', 2027], ['b28', 2028], ['any', 'all']]) assert.equal(await send('save', { ...device(n), batch }), 200);
  await older();
  await announce(db, [role({ id: 'old1' })], day);
  assert.equal(sent.length, 0, 'the first list is not news');
  const list = [role({ id: 'old1' }), role({ id: 'new1', pay: '₹50,000 a month' }), role({ id: 'late', firstPostedAt: new Date(Date.now() - 9 * 86_400_000).toISOString() })];
  await Promise.all([announce(db, list, day), announce(db, list, day)]);
  assert.deepEqual(sent.map((s) => s[0]).sort(), ['any', 'b27']);
  assert.deepEqual(sent[0][1], { title: 'SDE Intern at Acme Labs', body: '₹50,000 a month · Posted just now', url: '/?role=new1' });
  await older();
  await announce(db, list, day);
  // told_at moved back an hour, so the same role counts as unheard; a real clock never does this.
  sent.length = 0;
  await announce(db, list, day);
  assert.equal(sent.length, 0, 'nothing new, nothing sent');
});

test('no alerts at night; they arrive together in the morning', async () => {
  const sent = [];
  setSender(async (s, payload) => { sent.push(JSON.parse(payload)); return 201; });
  await db.query('delete from push_subs');
  await send('save', { ...device('sleeper'), batch: 2027 });
  await older();
  await db.query("update seen_roles set first_seen = now() - interval '9 days'");
  assert.equal(isNight(Date.parse('2026-12-23T20:00:00Z')), true);
  assert.equal(isNight(day), false);
  await announce(db, [role({ id: 'n1' })], Date.parse('2026-12-23T20:00:00Z'));
  await announce(db, [role({ id: 'n2', title: 'ML Intern' })], Date.parse('2026-12-23T22:00:00Z'));
  assert.equal(sent.length, 0);
  await announce(db, [], day);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].title, '2 new roles for the batch of 2027');
});

test('a role that names no batch reaches everyone, and a failed alert is sent again', async () => {
  const sent = [];
  await db.query('delete from push_subs');
  await db.query("update seen_roles set first_seen = now() - interval '9 days'");
  for (const [n, batch] of [['x27', 2027], ['x28', 2028]]) await send('save', { ...device(n), batch });
  await older();
  let status = 503;
  setSender(async (s, payload) => { if (status < 300) sent.push(JSON.parse(payload).title); return status; });
  const list = [role({ id: 'open1', title: 'Analyst', batches: [] })];
  await announce(db, list, day);
  assert.equal(sent.length, 0);
  status = 201;
  await announce(db, list, day);
  assert.deepEqual(sent, ['Analyst at Acme Labs', 'Analyst at Acme Labs']);
  await announce(db, list, day);
  assert.equal(sent.length, 2, 'told once');
});

test('a device can ask for a test alert, only for itself and only a few times', async () => {
  const sent = [];
  setSender(async (s, payload) => { sent.push(JSON.parse(payload)); return 201; });
  const mine = device('tester');
  assert.equal(await send('test', mine), 409, 'not signed up');
  await send('save', { ...mine, batch: 2027 });
  assert.equal(await send('test', mine), 200);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].tag, 'test');
  assert.equal(await send('test', mine, { origin: 'https://evil.example' }), 403);
  setSender(async () => 500);
  assert.equal(await send('test', mine), 502);
  setSender(async () => 410);
  assert.equal(await send('test', mine), 409);
  assert.equal((await db.query("select 1 from push_subs where endpoint like '%/tester'")).rows.length, 0, 'forgotten, so the app signs up again');
  setSender(async () => 201);
  await send('save', { ...mine, batch: 2027 });
  const more = [];
  for (let i = 0; i < 6; i += 1) more.push(await send('test', mine));
  assert.equal(more.at(-1), 429);
});

test('titles are sorted into software, not software and not clear', () => {
  const as = (want, ...titles) => titles.forEach((t) => assert.equal(isSoftware(t), want, t));
  as(true, 'SDE Intern', 'SDE-1', 'SDE 2', 'Associate SDE', 'Associate Software Engineers', 'Software Dev Engineer I', 'Software Development Engineer', 'Software Engineer (PhD, Early Careers)', 'Software Engineer - AI', 'Software Engineer Intern (CPD)',
    'SDE & ML Engineering Interns', 'Software Engineering Intern through this contest', 'Software Engineer Apprenticeship', 'Backend Intern', 'Backend Engineer', 'Frontend Engineer', 'Full Stack Developer', 'Programmer Analyst Role', 'Software Engineer, Customer Platform',
    'System Development Engineer I, Transportation Financial System', 'Android Developer Intern', 'SWE Intern', 'Software Engineer Campus Recruitment Drive');
  as(false, 'HR Intern', 'Talent Acquisition Intern - IT Recruitment', 'Talent Acquisition - Software Developer hiring', 'Legal Analyst', 'Analyst-Data Science', 'Data Scientist', 'Machine Learning, AI Intern', 'Social Media Intern', 'Trainee - Finance',
    'Associate- Customer Success - Intern', 'Field Service Engineer 1', 'Hardware Engineering Intern', 'Technical Support Specialist', 'Pre-Sales - Business Development Officer', 'Product Management Intern', 'Intern - People Partner', 'TATA Crucible Campus Quiz 2026', 'Software Sales Executive');
  as(null, 'Intern', 'Interns', 'Graduate Engineer Trainee', 'BUILD WITH CODEX – Win ₹6,00,000 in Cash Prizes!', "Voice'26", 'Technology Intern', 'Off Campus Drive 2027');
});

test('a device can wait for two batches and software roles only, and still hears about unclear ones', async () => {
  const sent = {};
  setSender(async (s, payload) => { (sent[s.endpoint.split('/').pop()] ??= []).push(JSON.parse(payload)); return 201; });
  await db.query('delete from push_subs');
  await db.query("update seen_roles set first_seen = now() - interval '9 days'");
  assert.equal(await send('save', { ...device('two'), batches: [2028, 2027], software: true }), 200);
  assert.equal(await send('save', { ...device('hr'), batches: [2027], software: false }), 200);
  assert.equal(await send('save', { ...device('bad'), batches: ['2027'] }), 400);
  assert.equal(await send('save', { ...device('bad'), batches: 2027 }), 400);
  // Signed up through the version before this one.
  await send('save', { ...device('old'), batch: 2029 });
  await db.query("update push_subs set batches = null where endpoint like '%/old'");
  await older();
  await announce(db, [role({ id: 's1', title: 'HR Intern', batches: [2027] })], day);
  assert.deepEqual(Object.keys(sent), ['hr'], 'a clear HR role is not sent to a software student');
  await announce(db, [role({ id: 's2', title: 'SDE Intern', batches: [2028] }), role({ id: 's3', title: 'Interns', batches: [] }), role({ id: 's4', title: 'Software Engineer', batches: [2026] }), role({ id: 's5', title: 'Data Scientist', batches: [2028] })], day);
  assert.equal(sent.two.length, 1, 'a skipped role does not make the next one wait');
  assert.deepEqual(sent.two[0], { title: '2 new roles for the batches of 2027 and 2028', body: 'SDE Intern at Acme Labs, Interns at Acme Labs', url: '/' });
  assert.equal(sent.old[0].title, 'Interns at Acme Labs');
  const mine = device('say'); await send('save', { ...mine, batches: [2027, 2028], software: true }); await send('test', mine);
  assert.equal(sent.say[0].body, 'You will hear about new software roles for the batches of 2027 and 2028 here.');
});

test('a removed app is forgotten, and turning alerts off deletes the address', async () => {
  await db.query('delete from push_subs');
  setSender(async () => 410);
  await send('save', { ...device('gone'), batch: 2027 });
  await older();
  await announce(db, [role({ id: 'g1' })], day);
  assert.equal((await db.query('select * from push_subs')).rows.length, 0);
  const mine = device('mine');
  await send('save', { ...mine, batch: 'all' });
  assert.equal(await send('drop', { endpoint: mine.endpoint }), 200);
  assert.equal((await db.query('select * from push_subs')).rows.length, 0);
});

test('alert sign-ups cannot point this server at other addresses', async () => {
  for (const endpoint of ['https://evil.example/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://fcm.googleapis.com:8443/x', 'https://127.0.0.1/', 5, null])
    assert.equal(await send('save', { ...device('x'), endpoint, batch: 2027 }), 400, String(endpoint));
  assert.equal(await send('save', { ...device('x'), keys: { p256dh: 'short', auth: 'x' }, batch: 2027 }), 400);
  assert.equal(await send('save', { ...device('x'), batch: 1 }), 400);
  assert.equal(await send('save', { ...device('x'), batch: 2027 }, { 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(await send('save', { ...device('x'), batch: 2027 }, { origin: 'https://evil.example' }), 403);
  const codes = await Promise.all(Array.from({ length: 35 }, (_, i) => send('save', { ...device(`f${i}`), batch: 2027 }, { 'x-real-ip': '5.5.5.5' })));
  assert.ok(codes.includes(429), 'one network cannot fill the list');
});

test('the signing key is steady, secret and accepted by the push library', async () => {
  const k = keys(SECRET);
  assert.deepEqual(k, keys(SECRET));
  assert.notEqual(k.publicKey, keys('another-secret-another-secret').publicKey);
  assert.deepEqual(await (await pushKey()).json(), { key: k.publicKey });
  const req = await webpush.generateRequestDetails(device('real'), JSON.stringify(words([role()], 2027)), { vapidDetails: { subject: 'https://site.example', ...k } });
  assert.match(req.headers.Authorization, /^vapid t=/);
  assert.ok(req.body.length > 50);
});

test('a contest page gives its host’s logo only when the names are the same', async () => {
  const page = (name) => JSON.stringify({ data: { competition: { organisation: { name, logoUrl: 'https://d8it4huxumps7.cloudfront.net/images/partners/acme.png' } } } });
  const contest = role({ applyUrl: 'https://unstop.com/competitions/acme-quiz-123456?lb=x', applyHost: 'unstop.com', official: false });
  assert.equal((await findLogo(contest, web({ 'competition/123456': page('Acme Labs'), 'acme.png': png() }))).type, 'image/png');
  assert.equal(await findLogo(contest, web({ 'competition/123456': page('Acme Agency'), 'acme.png': png() })), null);
});
