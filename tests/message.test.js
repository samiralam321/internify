import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LISTED_MAX, NOTE_MAX, findPosts, findSeniors, findTeam, followUp, fullMessage, gmailLink, isWebLink, mailLink, shortNote, subject, teamOf, withHttps } from '../src/lib/message.ts';

const me = { name: 'Riya Sharma', college: 'Delhi University', batch: 2027, resume: 'drive.google.com/file/d/1/view' };
const job = { title: 'SDE Intern', company: 'Razorpay', url: 'https://razorpay.com/jobs/1' };
const proof = 'I built a payments app that 300 students used';

test('the full message has everything the person needs, and nothing invented', () => {
  const m = fullMessage(me, job, 'ananya Rao', proof, { thisYear: 2026 });
  assert.match(m, /^Hi Ananya,\n\nI am Riya Sharma, graduating from Delhi University in 2027\. I am applying for SDE Intern at Razorpay\./);
  assert.match(m, /300 students used\.\n/);
  assert.match(m, /Resume: https:\/\/drive\.google\.com\/file\/d\/1\/view\nJob: https:\/\/razorpay\.com\/jobs\/1/);
  assert.match(m, /Thank you,\nRiya Sharma$/);
  assert.match(fullMessage({ ...me, batch: 2025 }, job, '', proof, { thisYear: 2026 }), /^Hi there,\n\nI am Riya Sharma, a 2025 graduate of Delhi University\./);
  assert.match(fullMessage({ ...me, name: '', resume: '' }, job, 'A', ''), /\[your name\][\s\S]*\[your resume link\]/);
});

test('a note to a listed employee leaves out links and fits what the server accepts', () => {
  const m = fullMessage(me, { ...job, title: 'x'.repeat(120), company: 'y'.repeat(80) }, 'Ananya', 'z'.repeat(300), { links: false });
  assert.ok(!m.includes('http'));
  assert.ok(m.length >= 40);
  assert.ok(fullMessage(me, job, 'Ananya', 'z'.repeat(300), { links: false }).length <= LISTED_MAX);
});

test('the invite always fits LinkedIn’s limit', () => {
  assert.match(shortNote(me, job, 'Ananya', 'I built a payments app'), /built a payments app\. Would you be open/);
  for (const college of ['DU', 'Indian Institute of Information Technology, Design and Manufacturing, Kancheepuram']) {
    for (const title of ['SDE Intern', 'Software Engineering Intern, Payments Platform (Summer 2027), Bengaluru or Remote']) {
      for (const company of ['HP', 'c'.repeat(80), 'c'.repeat(400)]) {
        const n = shortNote({ ...me, college }, { ...job, title, company }, 'Ananya', 'z'.repeat(300));
        assert.ok(n.length <= NOTE_MAX && n.startsWith('Hi Ananya,'), `${n.length}`);
      }
    }
  }
});

test('the team is worked out from the opening', () => {
  for (const [title, team] of [['SDE Intern', 'software engineer'], ['[Backend, Onsite] Software Engineering Intern', 'software engineer'], ['Data Science + AI Intern', 'data scientist'],
    ['Data Engineer 2027', 'data engineer'], ['Business Analyst', 'analyst'], ['Product Management Intern', 'product manager'], ['UX Design Intern', 'designer'], ['Talent Acquisition Intern', 'talent acquisition'],
    ['Mechanical Intern (2027)', 'Mechanical'], ['Intern', '']]) assert.equal(teamOf(title), team, title);
});

test('links go only to LinkedIn, Gmail or the mail app, whatever is typed', () => {
  const odd = 'A&B" OR "x#/../?q=1\n';
  for (const u of [findPosts(odd), findTeam(odd, odd), findSeniors(odd, odd)]) {
    const url = new URL(u);
    assert.equal(url.origin, 'https://www.linkedin.com');
    assert.match(url.pathname, /^\/search\/results\/(people|content)\/$/);
    assert.equal(url.searchParams.get('keywords').split('"').length % 2, 1, 'quotes stay in pairs');
  }
  const g = new URL(gmailLink('a@b.com&bcc=evil@x.com', subject(me, job), 'line 1\nR&D #1'));
  assert.equal(g.origin, 'https://mail.google.com');
  assert.equal(g.searchParams.get('bcc'), null);
  assert.equal(g.searchParams.get('body'), 'line 1\nR&D #1');
  assert.ok(!/[&?]bcc=/.test(mailLink('a@b.com?bcc=evil@x.com', 's', 'b')));
});

test('resume links are checked', () => {
  assert.equal(withHttps(' drive.google.com/x '), 'https://drive.google.com/x');
  assert.ok(isWebLink('drive.google.com/x') && isWebLink('https://a.dev/cv.pdf'));
  for (const bad of ['', 'resume', 'javascript:alert(1)', 'file:///c/cv.pdf', 'http://']) assert.ok(!isWebLink(bad), bad);
});

test('the follow-up names the role and asks one thing', () => {
  assert.match(followUp('Riya', job, 'Ananya Rao'), /^Hi Ananya,\n\nA quick follow-up on my note about SDE Intern at Razorpay\./);
});
