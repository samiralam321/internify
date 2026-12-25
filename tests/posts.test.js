import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anonymous, getFeed, resetFeedMemory } from '../server/feed.js';
import { resolveLink } from '../server/links.js';
import { curate, extractPosts, labelDestination, monthlyRupees, parseBatches, parseDeadline, parsePost } from '../server/posts.js';

const at = '2026-12-20T10:00:00.000Z';
const post = (text, extra = {}) => ({ source: 'demo_source', messageId: 7, postedAt: at, text, ...extra });
const wrap = (id, html, time = at, cls = '') =>
  `<div class="site_widget_message_wrap"><div class="site_widget_message ${cls}" data-post="demo_source/${id}"><div class="site_widget_message_text js-message_text" dir="auto">${html}</div><time datetime="${time}"></time></div></div>`;

test('reads the "X is hiring for Y" format', () => {
  const [job] = parsePost(post('Nudge Is Hiring For Software Engineering Intern\nBatch: 2027, 2026\nStipend: ₹20k to ₹30k / Month\n\nLink: https://nudge.keka.com/careers/jobdetails/94987'));
  assert.equal(job.company, 'Nudge');
  assert.equal(job.title, 'Software Engineering Intern');
  assert.equal(job.kind, 'internship');
  assert.deepEqual(job.batches, [2026, 2027]);
  assert.equal(job.payMonthly, 30000);
});

test('reads the labelled "Company / Role" format', () => {
  const [job] = parsePost(post('Company : Zebra Technologies\nRole : Software Engineering Intern\nEligible Batches : 2027, 2028 Graduates\nLocation : Bengaluru\nLast date to Apply : 6 January 2027\n\nJoin Our Communities : https://linktr.ee/x\nApply Link : https://zebra.wd501.myworkdayjobs.com/job/1'));
  assert.equal(job.companySlug, 'zebra-technologies');
  assert.equal(job.location, 'Bengaluru');
  assert.equal(job.deadline, '2027-01-06T18:29:59.000Z');
});

test('reads the "X Hiring Y" format', () => {
  const read = (headline, more = '') => parsePost(post(`${headline}:\n\nGraduation Year: 2027 / 2028\n\nStipend: 1.25L per month\nLocation: Bengaluru / Pune\n\nApply Link: https://a.example/1\n\nFollow on WhatsApp for more jobs: https://whatsapp.com/channel/abc${more}`))
    .map((j) => [j.company, j.title, j.kind]);
  assert.deepEqual(read('Amazon Hiring SDE Intern'), [['Amazon', 'SDE Intern', 'internship']]);
  assert.deepEqual(read('American Express Hiring Analyst-Data Science'), [['American Express', 'Analyst-Data Science', 'fulltime']]);
  assert.deepEqual(read('QualComm Mass Hiring Associate Software Engineer'), [['Qualcomm', 'Associate Software Engineer', 'fulltime']]);
  assert.deepEqual(read('Nasdaq Off Campus Hiring', '\nRoles:\n- AI/ML Intern\n- Data Science Intern'), [['Nasdaq', 'Multiple roles', 'internship']]);
  assert.deepEqual(read('Goldman Sachs Summer Analyst Program'), [['Goldman Sachs', 'Summer Analyst Program', 'internship']]);
  assert.deepEqual(read('Companies Mass Hiring Software Engineering Intern through this contest'), [[null, 'Software Engineering Intern through this contest', 'challenge']]);
  assert.deepEqual(read('Urgent Hiring for Java Developer'), [[null, 'Java Developer', 'fulltime']]);
  assert.deepEqual(read('Microsoft Excel Bootcamp'), [[null, 'Microsoft Excel Bootcamp', 'challenge']]);
});

test('a post marked closed takes the opening down everywhere', () => {
  const now = Date.parse(at) + 60_000;
  const shut = parsePost(post('Heizen Hiring SDE:\nGraduation Year: 2027\nApply Link: https://heizen.work/sde\n\nEdit: Application Closed ❌'));
  const other = parsePost(post('Heizen Is Hiring For SDE\nBatch: 2027\nLink: https://heizen.work/sde?utm_source=x', { messageId: 8 }));
  assert.equal(curate(other, { now, maxAgeDays: 45 }).length, 1);
  assert.equal(curate([...shut, ...other], { now, maxAgeDays: 45 }).length, 0);
  assert.equal(curate(parsePost(post('Acme Hiring SDE:\nBatch: 2027\nNote: closed on Sundays\nLink: https://acme.com/1')), { now, maxAgeDays: 45 }).length, 1);
});

test('reads degree and experience when no batch is named', () => {
  const read = (more, link = 'https://a.example/1') => parsePost(post(`Acme is hiring\nPosition: Junior Engineer\n${more}\n\nApply Link: ${link}`));
  assert.equal(read('Qualifications: Bachelor’s/ Master’s Degree\nExperience: 0-3 (Years)')[0].eligibility, 'Bachelor’s / Master’s Degree, 0-3 Years of experience');
  assert.equal(read('Degree: Not Disclosed\nExperience: Freshers')[0].eligibility, 'Freshers');
  assert.equal(read('Batch: 2027\nExperience: Freshers')[0].eligibility, '2027');
  assert.equal(read('Location: Pune')[0].eligibility, null);
  assert.equal(read('Experience: 3-5 years').length, 0);
  assert.equal(read('Experience: Freshers / 5 years').length, 1);
  assert.equal(read('Location: Pune', 'https://a.example/jobs/12-software-engineer-phd-early-career')[0].title, 'Junior Engineer (PhD)');
});

test('an advert for a class is not a role', () => {
  assert.deepEqual(parsePost(post('🚀 Top Companies Are Hiring Freshers in Data Analytics!\nGet a job by attending the FREE GenAI Webinar!\nHighest CTC of ₹35 LPA*\nSalary: 10 LPA\n\nRegister: https://a.example/1')), []);
  assert.deepEqual(parsePost(post('🚀 Top Companies Are Hiring Freshers\n\nApply: https://a.example/1')), []);
});

test('splits one post with several roles', () => {
  const jobs = parsePost(post('Micro1 Is Hiring For Multiple Role, Location: Remote\nBatch: 2025, 2026\nPay: $65 - $120/hour\n\n1. Frontend Engineer\nLink: https://a.example/1\n\n2. Backend Engineer\nLink: https://a.example/2'));
  assert.deepEqual(jobs.map((j) => j.title), ['Frontend Engineer', 'Backend Engineer']);
  assert.ok(jobs.every((j) => j.kind === 'contract' && j.remote && j.company === 'micro1'));
  const labelled = parsePost(post('Paypal Is Hiring\nBatch: 2028\n\nAI Intern: https://a.example/1\n\nSecurity Intern: https://a.example/2'));
  assert.deepEqual(labelled.map((j) => [j.company, j.title]), [['PayPal', 'AI Intern'], ['PayPal', 'Security Intern']]);
});

test('ignores greetings, promotion and links that are not applications', () => {
  assert.deepEqual(parsePost(post('Happy Diwali Dostoo!')), []);
  assert.deepEqual(parsePost(post('We are on WhatsApp too.\nJoin now: https://whatsapp.com/channel/abc')), []);
  assert.deepEqual(parsePost(post('An initiative for placement cells\nhttps://lnkd.in/p/abc')), []);
  assert.deepEqual(parsePost(post('X Is Hiring For Y\nLink: javascript:alert(1)')), []);
});

test('challenges close at the end of their event window', () => {
  const [job] = parsePost(post("Challenge : What's your AI-Q?\nEligibility : All College Students\nEvent Timeline : October 29 - December 14\nApply Link : https://a.example/x", { postedAt: '2026-12-03T00:00:00.000Z' }));
  assert.equal(job.kind, 'challenge');
  assert.equal(job.openToAll, true);
  assert.equal(job.deadline, '2026-12-14T18:29:59.000Z');
  assert.equal(curate([job], { now: Date.parse(at), maxAgeDays: 45 }).length, 0);
});

test('deadline formats', () => {
  const posted = new Date(at);
  assert.equal(parseDeadline('30 December 2026', posted)?.slice(0, 10), '2026-12-30');
  assert.equal(parseDeadline('29/01/2027', posted)?.slice(0, 10), '2027-01-29');
  assert.equal(parseDeadline('22 of November 2026', posted)?.slice(0, 10), '2026-11-22');
  assert.equal(parseDeadline('5 Jan', posted)?.slice(0, 10), '2027-01-05');
  assert.equal(parseDeadline('soon', posted), null);
});

test('pay is comparable across formats', () => {
  assert.equal(monthlyRupees('1.25L / Month'), 125000);
  assert.equal(monthlyRupees('18-24 LPA'), 200000);
  assert.equal(monthlyRupees('INR 80K - 1 Lakh per month PPO Opportunity'), 100000);
  assert.equal(monthlyRupees('₹50,000 - ₹1,50,000 / Month'), 150000);
  assert.equal(monthlyRupees('Competitive'), null);
});

test('batches', () => {
  assert.deepEqual(parseBatches('2028, 2027 Graduates'), { years: [2027, 2028], all: false });
  assert.deepEqual(parseBatches('All College Students'), { years: [], all: true });
});

test('html: decodes entities, keeps full hrefs, skips pinned notices', () => {
  const posts = extractPosts(
    wrap(1, 'R&amp;D Is Hiring For Intern<br/>Link: <a href="https://a.example/very/long?x=1&amp;y=2">https://a.example/very…</a>') +
    wrap(2, 'Someone pinned «x»', at, 'service_message'));
  assert.equal(posts.length, 1);
  assert.match(posts[0].text, /^R&D Is Hiring/);
  assert.match(posts[0].text, /https:\/\/a\.example\/very\/long\?x=1&y=2$/);
});

test('a repost of the same opening appears once, with gaps filled', () => {
  const a = parsePost(post('Amazon Is Hiring For SDE Intern\nBatch: 2028\nLink: https://amazon.jobs/1?utm_source=a'))[0];
  const b = parsePost(post('Amazon Is Hiring For SDE Intern\nStipend: 1L / Month\nLink: https://amazon.jobs/1', { messageId: 3, postedAt: '2026-12-14T00:00:00.000Z' }))[0];
  const out = curate([b, a], { now: Date.parse(at), maxAgeDays: 45 });
  assert.equal(out.length, 1);
  assert.equal(out[0].id, a.id);
  assert.equal(out[0].pay, '1L / Month');
  assert.equal(out[0].firstPostedAt, b.postedAt);
});

test('short links: follows only known shorteners and survives failure', async () => {
  const hop = async () => new Response(null, { status: 301, headers: { location: 'https://jobs.example/9' } });
  assert.equal(await resolveLink('https://tinyurl.com/t1', hop), 'https://jobs.example/9');
  assert.equal(await resolveLink('https://tinyurl.com/t2', async () => { throw new Error('down'); }), 'https://tinyurl.com/t2');
  assert.equal(await resolveLink('https://other.example/z', async () => { throw new Error('must not be called'); }), 'https://other.example/z');
  const evil = async () => new Response(null, { status: 301, headers: { location: 'javascript:alert(1)' } });
  assert.equal(await resolveLink('https://tinyurl.com/t3', evil), 'https://tinyurl.com/t3');
});

process.env.FEED_SOURCES = 'https://posts.example/s/first_source, https://posts.example/s/second_source,not an address,https://posts.example/s/third_source';

test('feed: one source down still serves the others; all down serves the last good copy', async () => {
  resetFeedMemory();
  const page = wrap(9, 'Nudge Is Hiring For Intern<br/>Link: <a href="https://nudge.keka.com/1">https://nudge.keka.com/1</a>');
  const half = async (url) => (String(url).includes('second_source') ? new Response(String(url).includes('before') ? '' : page) : new Response('', { status: 500 }));
  const now = Date.parse(at);
  const feed = await getFeed({ now, fetcher: half });
  assert.equal(feed.jobs.length, 1);
  assert.deepEqual(feed.sources.map((s) => s.ok), [false, true, false]);
  assert.doesNotMatch(JSON.stringify(feed), /_source|posts\.example/i);
  const down = async () => { throw new Error('offline'); };
  const stale = await getFeed({ now: now + 600_000, fetcher: down });
  assert.equal(stale.fetchedAt, feed.fetchedAt);
  resetFeedMemory();
  await assert.rejects(getFeed({ now, fetcher: down }));
});

test('feed: with no sources set, the employers’ own lists still fill the page', async () => {
  const kept = process.env.FEED_SOURCES;
  process.env.FEED_SOURCES = '';
  resetFeedMemory();
  const feed = await getFeed({ now: Date.parse(at), fetcher: async () => { throw new Error('nothing should be read'); } });
  assert.deepEqual([feed.jobs, feed.sources], [[], []]);
  process.env.FEED_SOURCES = kept;
  resetFeedMemory();
});

test('visitors never see where a role was found', () => {
  const [job] = parsePost(post('Company: Acme\nRole: SDE Intern\nApply: https://acme.com/jobs/1?id=5&utm_source=x&utm_campaign=Demo_Source'));
  const out = anonymous(job, ['demo_source']);
  assert.equal(out.applyUrl, 'https://acme.com/jobs/1?id=5');
  assert.match(out.id, /^[0-9a-f]{12}$/);
  assert.ok(!('source' in out));
  // A link that itself names the source cannot be cleaned, so the role is left out.
  assert.equal(anonymous({ ...job, applyUrl: 'https://www.linkedin.com/posts/someone_demo-source-share-1' }, ['demo_source']), null);
});

test('a look-alike address is never labelled as the company', () => {
  const [google] = parsePost(post('Company: Google\nRole: SDE Intern\nApply: https://bit.ly/x'));
  const official = (job, url) => labelDestination(job, url).official;
  assert.equal(official(google, 'https://careers.google.com/jobs/1'), true);
  for (const url of ['https://google-careers.xyz/apply', 'https://google.apply-now.in/1', 'https://googlejobs.com/1', 'https://docs.google.com/forms/d/1', 'https://sites.google.com/view/x'])
    assert.equal(official(google, url), false, url);
  const [acme] = parsePost(post('Company: Acme Labs\nRole: SDE Intern\nApply: https://bit.ly/y'));
  assert.equal(official(acme, 'https://careers.acmelabs.co.in/1'), true);
  assert.equal(official(acme, 'https://acmelabs-hiring.com/1'), false);
});

test('a shared link still works after the same job is posted again', () => {
  const [a] = parsePost(post('Company: Acme\nRole: SDE\nApply: https://acme.com/jobs/1'));
  const [b] = parsePost(post('Company: Acme\nRole: SDE\nApply: https://acme.com/jobs/1?utm_source=z', { messageId: 99, source: 'other_source' }));
  assert.equal(anonymous(a, ['demo_source']).id, anonymous(b, ['demo_source']).id);
});

test('a flood of visits causes one read, and a failure is not retried in a rush', async () => {
  resetFeedMemory();
  let calls = 0;
  const down = async () => { calls += 1; throw new Error('offline'); };
  const now = Date.parse(at);
  await Promise.all(Array.from({ length: 20 }, () => assert.rejects(getFeed({ now, fetcher: down }))));
  const first = calls;
  assert.ok(first <= 6, `${first} calls`);
  await assert.rejects(getFeed({ now: now + 5000, fetcher: down }));
  assert.equal(calls, first);
});
