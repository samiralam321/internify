import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { GET } from '../api/fit.js';
import { resetFeedMemory } from '../server/feed.js';
import { jobNeeds } from '../server/fit.js';
import { boardOf, describe as pageText, forgetJobTexts, jobText } from '../server/jobtext.js';
import { compare, readJob } from '../shared/fit.js';
import { db, setup, signIn } from './helpers.js';

const RESUME = `Ravi Kumar
Education
B.Tech Computer Science, NIT Patna, 2023 - 2027, CGPA 8.4
Class XII, CBSE, 2023
Projects
Built a queue service in Go used by 2,000 students
Bus tracking app in Kotlin, cut waiting time by 20%
Skills
Languages: Go, Python, SQL
Tools: React, MySQL, Linux`;
const JOB = `About Acme
Acme is the leading platform for retail and uses Kubernetes and Scala everywhere.
What you will do
Build REST APIs with the platform team.
Requirements
Good knowledge of at least one language such as Java, Python or C++.
Strong SQL and data structures.
Docker is required.
Good to have
AWS, Azure or GCP. Experience with Angular is a plus.
Benefits
Learn Tableau with a yearly budget.
${'We care about people and good work. '.repeat(6)}`;
const role = { id: 'abc123abc123', title: 'Backend Intern', company: 'Acme', applyUrl: 'https://careers.acme.com/1', official: true, batches: [2027] };
const at = (job, name) => job.needs.find((n) => n.any.includes(name));
const page = (html, type = 'text/html') => async () => new Response(html, { headers: { 'content-type': type } });

before(async () => {
  setup();
  await signIn('warm@example.org'); // makes the tables
  await db.query('insert into feed_copy (id, body) values (1, $1)', [JSON.stringify({ jobs: [role, { ...role, id: 'closedsite01', official: false }] })]);
});
beforeEach(async () => { forgetJobTexts(); resetFeedMemory(); await db.query("delete from rate_limits where key like 'fit%'"); });

test('reads what is required, what is a choice, and what is only nice to have', () => {
  const job = readJob(JOB, role.title);
  assert.deepEqual(at(job, 'Java'), { any: ['Java', 'Python', 'C++'], level: 2 });
  assert.equal(at(job, 'SQL').level, 2);
  assert.equal(at(job, 'Docker').level, 2);
  assert.equal(at(job, 'REST APIs').level, 1);
  assert.deepEqual(at(job, 'AWS'), { any: ['AWS', 'Azure', 'Google Cloud'], level: 0 });
  assert.equal(at(job, 'Angular').level, 0);
  for (const about of ['Kubernetes', 'Scala', 'Tableau']) assert.equal(at(job, about), undefined, about);
});

test('separates a choice from the rest of a list', () => {
  const lists = (line) => readJob(`Requirements\n${line}`).needs.map((n) => n.any.join('|')).sort();
  assert.deepEqual(lists('Java or Go, SQL and Docker'), ['Docker', 'Java|Go', 'SQL']);
  assert.deepEqual(lists('SQL and Java or Go'), ['Java|Go', 'SQL']);
  assert.deepEqual(lists('Java, Go and SQL'), ['Go', 'Java', 'SQL']);
});

test('every match quotes the resume, and gaps say what to do', () => {
  const fit = compare(readJob(JOB, role.title), RESUME, [2027]);
  assert.equal(fit.verdict, 'possible');
  assert.deepEqual(fit.warnings, []);
  for (const m of fit.matches) assert.ok(RESUME.includes(m.quote.replaceAll('…', '')), m.quote);
  assert.ok(fit.matches.some((m) => m.need === 'Python'));
  assert.deepEqual(fit.gaps.filter((g) => g.must).map((g) => g.need), ['Data structures and algorithms', 'Docker']);
  assert.match(fit.gaps.find((g) => g.need === 'Angular').step, /You know React, which is close/);
  assert.ok(fit.tips.some((t) => /You list/.test(t)));
});

test('finds skills however the resume is laid out', () => {
  const job = readJob('Requirements\nPython, SQL and Docker');
  for (const cv of ['Skills: Python, SQL, Docker', 'SKILLS\nPython\nSQL\nDocker', 'Technical Skills\nLanguages: Python, SQL\nTools: Docker', '• Python | SQL | Docker', 'Languages: Python\nDatabases: MySQL\nDevOps: Kubernetes']) {
    assert.equal(compare(job, cv).matches.length, 3, cv);
  }
});

test('rules of the job come before skills', () => {
  const rules = (text, batches = [], title = '') => compare(readJob(text, title), RESUME, batches);
  assert.match(rules(JOB, [2025, 2026]).warnings[0], /2025 and 2026 graduates, and your resume says 2027/);
  assert.equal(rules(JOB, [2026]).verdict, 'stretch');
  assert.match(rules(`${JOB}\nEligibility: CGPA 9 and above`).warnings[0], /CGPA of 9/);
  assert.deepEqual(rules(`${JOB}\nEligibility: CGPA 8 and above`).warnings, []);
  assert.match(rules(`${JOB}\nExperience: 3-5 years`).warnings[0], /3 or more years/);
  assert.deepEqual(rules(`${JOB}\nExperience: 0 - 1 years`).warnings, []);
  assert.match(rules(JOB, [], 'Research Intern, PhD').warnings[0], /PhD/);
  assert.match(rules(`${JOB}\nMust be finishing a Master’s degree.`).warnings[0], /Master/);
  assert.deepEqual(rules(`${JOB}\nWe have 25 years of experience in retail.`, [2027]).warnings, []);
});

test('short words are not mistaken for skills', () => {
  const none = readJob('Requirements\nGo beyond the brief and excel in a fast team. React quickly to change, and spark ideas.\nPlan C is a swift rest.', 'Intern');
  assert.deepEqual(none.needs.map((n) => n.any[0]).filter((n) => n !== 'React'), []);
  const real = readJob('Requirements\nGo, Rust, C, R and Python', 'Intern');
  assert.deepEqual(real.needs.map((n) => n.any[0]).sort(), ['C', 'Go', 'Python', 'R', 'Rust']);
  assert.deepEqual(readJob('Requirements\nJavaScript, React Native and SQL Server', '').needs.map((n) => n.any[0]).sort(), ['JavaScript', 'React Native', 'SQL Server']);
  assert.equal(at(readJob('Requirements\nRecruitment of vendors, Java', 'Software Engineer'), 'Recruitment'), undefined);
});

test('says it cannot tell when the page names too little', () => {
  const fit = compare(readJob('We need a cheerful intern.', 'Intern'), RESUME);
  assert.equal(fit.verdict, 'unclear');
  assert.deepEqual([fit.matches, fit.gaps], [[], []]);
  const one = compare(readJob('Requirements\nPython', 'Intern'), RESUME);
  assert.deepEqual([one.verdict, one.summary], ['unclear', 'Your resume shows the one skill this job names.']);
  // The same single skill, on a role for this student's batch.
  assert.equal(compare(readJob('Requirements\nPython', 'Intern'), RESUME, [2027]).verdict, 'possible');
});

test('long or strange text is read quickly and never fails', () => {
  const started = Date.now();
  for (const s of ['', '\u0000\u202e', 'a'.repeat(20_000), 'java, '.repeat(3000), '((((/&|'.repeat(2500), `${'data '.repeat(3000)}`, 'c '.repeat(9000), '1 '.repeat(9000), `${' '.repeat(19_000)}x`]) {
    compare(readJob(s, s.slice(0, 200)), s);
    compare(readJob(JOB, ''), s);
  }
  assert.ok(Date.now() - started < 4000, `${Date.now() - started} ms`);
});

test('the server gives only facts about the job, and can share them', async () => {
  const got = await jobNeeds(db, role.id, '1.1.1.1', page(`<nav>Menu</nav><main><h1>Intern</h1>${JOB.split('\n').map((l) => `<p>${l}</p>`).join('')}</main>`));
  assert.equal(at(got.job, 'Docker').level, 2);
  assert.doesNotMatch(JSON.stringify(got), /platform team/);
  assert.deepEqual(await jobNeeds(db, 'closedsite01', '1.1.1.1', page('x')), { job: null });
  assert.deepEqual(await jobNeeds(db, 'notinthelist', '1.1.1.1', page('')), { job: null });
  const res = await GET(new Request('http://localhost/api/fit?id=closedsite01', { headers: { 'x-real-ip': '2.2.2.2' } }));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('cache-control'), /^public/);
  assert.equal(res.headers.get('set-cookie'), null);
  const bad = await GET(new Request(`http://localhost/api/fit?id=${encodeURIComponent("x' or 1=1")}`));
  assert.equal(bad.status, 400);
  assert.match(bad.headers.get('cache-control'), /no-store/);
  await db.query("insert into rate_limits (key, window_start, n) values ('fit:3.3.3.3', to_timestamp(floor(extract(epoch from now()) / 3600) * 3600), 120)");
  await assert.rejects(jobNeeds(db, role.id, '3.3.3.3', page('')), (err) => err.status === 429);
});

test('reads a job page only on its own https site', async () => {
  const seen = [];
  const jump = (to) => async (url) => { seen.push(url); return url === role.applyUrl ? new Response(null, { status: 302, headers: { location: to } }) : new Response(`<main>${JOB}</main>`, { headers: { 'content-type': 'text/html' } }); };
  for (const to of ['http://careers.acme.com/2', 'https://169.254.169.254/latest', 'https://evil.example/', 'https://careers.acme.com:8443/']) { forgetJobTexts(); assert.equal(await jobText(role, jump(to)), null); }
  assert.equal(seen.length, 4);
  assert.match(await jobText(role, jump('/jobs/2')), /REST APIs/);
  forgetJobTexts();
  assert.equal(await jobText({ ...role, applyUrl: 'http://careers.acme.com/1' }, page(`<main>${JOB}</main>`)), null);
});

test('reads open job sites and known new addresses, and never opens LinkedIn', async () => {
  const seen = [];
  const html = `<main>${JOB}</main>`;
  const net = (map) => async (url) => { seen.push(url); const hit = map[url]; return typeof hit === 'string' ? new Response(hit, { headers: { 'content-type': hit.startsWith('{') ? 'application/json' : 'text/html' } }) : hit ? new Response(null, { status: 302, headers: { location: hit.to } }) : new Response(null, { status: 404 }); };
  const text = (applyUrl, map, more = {}) => { forgetJobTexts(); seen.length = 0; return jobText({ ...role, applyUrl, ...more }, net(map)); };
  assert.match(await text('https://jobs.deel.com/a/1', { 'https://jobs.deel.com/a/1': html }, { official: false }), /REST APIs/);
  assert.match(await text('https://redirect.viglink.com/?u=https%3A%2F%2Fjobs.deel.com%2Fa%2F1&key=x', { 'https://jobs.deel.com/a/1': html }, { official: false }), /REST APIs/);
  assert.match(await text('https://www.amazon.jobs/en/jobs/1', { 'https://www.amazon.jobs/en/jobs/1': { to: 'https://atoz.amazon/en-us/jobs/job/1' }, 'https://atoz.amazon/en-us/jobs/job/1': html }), /REST APIs/);
  assert.equal(await text('https://redirect.viglink.com/?u=https%3A%2F%2F169.254.169.254%2Flatest', {}, { official: false }), null);
  assert.equal(await text('https://unknown.example/1', {}, { official: false }), null);
  for (const url of ['https://www.linkedin.com/jobs/view/1', 'https://in.linkedin.com/jobs/view/1', 'https://redirect.viglink.com/?u=https%3A%2F%2Fwww.linkedin.com%2Fjobs%2Fview%2F1'])
    for (const official of [true, false]) { assert.equal(await text(url, {}, { official }), null); assert.deepEqual(seen, [], url); }
  const oracle = JSON.stringify({ items: [{ ExternalDescriptionStr: `<p>${JOB}</p>`, ExternalQualificationsStr: null }] });
  assert.match(await text('https://abc.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/26017301', { 'https://abc.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%2226017301%22,siteNumber=CX_1': oracle }), /REST APIs/);
  assert.match(await text('https://unstop.com/jobs/sde-acme-1772721?lb=x', { 'https://unstop.com/api/public/competition/1772721': JSON.stringify({ data: { competition: { details: JOB } } }) }, { official: false }), /REST APIs/);
});

test('a LinkedIn job is read from the employer’s own list when it is there once', async () => {
  const lever = (...titles) => async (url) => (url.startsWith('https://api.lever.co/v0/postings/paytm') ? Response.json(titles.map((t, i) => ({ id: String(i), text: t, hostedUrl: 'https://jobs.lever.co/paytm/1', createdAt: 1, descriptionPlain: JOB, categories: {} }))) : new Response(null, { status: 404 }));
  const job = { ...role, title: 'Backend  Intern', companySlug: 'paytm', applyUrl: 'https://www.linkedin.com/jobs/view/1', official: false };
  assert.match(await jobText(job, lever('Backend Intern', 'HR Intern')), /REST APIs/);
  forgetJobTexts();
  assert.equal(await jobText(job, lever('Backend Intern', 'Backend Intern')), null, 'two with one name');
  assert.equal(await jobText(job, lever('HR Intern')), null);
});

test('finds a description that the page keeps in its scripts', () => {
  const posting = JSON.stringify({ '@type': 'JobPosting', description: `<p>${JOB}</p>` });
  assert.match(pageText(`<script>self.__next_f.push(${JSON.stringify([1, posting])})</script><p>Menu</p>`), /^About Acme/);
  const data = JSON.stringify({ loaderData: { jobDetails: { jobsData: { jobSummary: JOB, minimumQualifications: 'Knows Rust' } } } });
  assert.match(pageText(`<script>window.__staticRouterHydrationData = JSON.parse(${JSON.stringify(data)});</script>`), /REST APIs[\s\S]*Minimum qualifications\nKnows Rust/);
  assert.equal(pageText('<script>self.__next_f.push([1,"JobPosting {"])</script><main>Short</main>'), 'Short');
});

test('finds the description and the hiring system', () => {
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@graph': [{ '@type': 'JobPosting', description: `<p>${JOB}</p>` }] })}</script><p>Cookies</p>`;
  assert.match(pageText(ld), /^About Acme/);
  assert.doesNotMatch(pageText(ld), /Cookies/);
  const sys = (u) => { const b = boardOf(new URL(u)); return b && `${b.system}/${b.token}/${b.id}`; };
  assert.equal(sys('https://jobs.smartrecruiters.com/Swiggy/744000-intern'), 'smartrecruiters/Swiggy/744000');
  assert.equal(sys('https://job-boards.greenhouse.io/groww/jobs/123'), 'greenhouse/groww/123');
  assert.equal(sys('https://www.rubrik.com/careers?gh_jid=77'), 'greenhouse/rubrik/77');
  assert.equal(sys('https://www.rubrik.com/company/careers/departments/job.8166537'), 'greenhouse/rubrik/8166537');
  assert.equal(sys('https://careers.acme.com/job.8166537'), null);
  assert.equal(sys('https://jobs.lever.co/%2e%2e/x'), null);
  assert.equal(sys('https://careers.acme.com/1'), null);
});

test('teams, degrees and a choice of languages are not a list of required skills', () => {
  const must = (text) => readJob(text, 'Software Engineer').needs.filter((n) => n.level === 2).map((n) => n.any.join('/'));
  assert.deepEqual(must('Skills exposure/Opportunity to work in areas such as: Full stack, AI/ML, Cloud, Salesforce\nRequirements:\nJava'), ['Java']);
  assert.deepEqual(must('Requirements:\nData Science and Artificial Intelligence\nComputer Science, Information Technology\nSQL'), ['SQL']);
  assert.deepEqual(must('Requirements:\nProficiency in Golang, Python, or another backend programming language'), ['Go/Python']);
  assert.deepEqual(must('What do you need to bring:\nStrong machine learning skills\nPython'), ['Machine learning', 'Python']);
});
