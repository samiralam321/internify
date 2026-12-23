// Writes the referral note and builds the links that open the student's own
// mail or LinkedIn. Pure functions, so every rule here is tested.

export interface Details { name: string; college: string; batch: number; resume: string }
export interface Target { title: string; company: string; url: string }

/** Length LinkedIn allows for a note with a connection request on a free account. */
export const NOTE_MAX = 200;
/** Longest note the server accepts for a person listed on Internify. */
export const LISTED_MAX = 700;

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();
const sentence = (s: string) => { const t = tidy(s); return t && !/[.!?]$/.test(t) ? `${t}.` : t; };
const or = (s: string, blank: string) => tidy(s) || `[${blank}]`;
export const firstName = (s: string) => { const w = tidy(s).split(' ')[0] ?? ''; return w.charAt(0).toUpperCase() + w.slice(1); };
export const withHttps = (s: string) => { const t = s.trim(); return t && !/^[a-z][a-z\d+.-]*:/i.test(t) ? `https://${t}` : t; };
export const isWebLink = (s: string) => { const u = withHttps(s); return URL.canParse(u) && /^https?:$/.test(new URL(u).protocol) && new URL(u).hostname.includes('.'); };

const hello = (person: string) => `Hi ${firstName(person) || 'there'},`;
const about = (d: Details, thisYear: number) => {
  const who = `I am ${or(d.name, 'your name')}`;
  const where = or(d.college, 'your college');
  return d.batch < thisYear ? `${who}, a ${d.batch} graduate of ${where}` : `${who}, graduating from ${where} in ${d.batch}`;
};

export const subject = (d: Details, t: Target) => tidy(`Referral for ${t.title} at ${t.company}: ${or(d.name, 'your name')}`);

/** The full message. Someone listed here sees the resume and opening beside it, so links are left out for them. */
export function fullMessage(d: Details, t: Target, person: string, proof: string, { links = true, thisYear = new Date().getFullYear() } = {}) {
  return [
    hello(person),
    `${about(d, thisYear)}. I am applying for ${tidy(t.title)} at ${tidy(t.company)}.`,
    sentence(proof) || '[One thing you built or did that fits this role.]',
    'Would you be open to referring me? If someone else in the team is a better person to ask, a name would help a lot.',
    links && `Resume: ${d.resume ? withHttps(d.resume) : '[your resume link]'}\nJob: ${t.url}`,
    `Thank you,\n${or(d.name, 'your name')}`,
  ].filter(Boolean).join('\n\n');
}

/** The short note for a connection request: as much as fits, most useful part first. */
export function shortNote(d: Details, t: Target, person: string, proof: string) {
  const me = or(firstName(d.name), 'your name');
  const role = `${tidy(t.title)} at ${tidy(t.company)}`;
  const ask = 'Would you be open to referring me?';
  const from = `${or(d.college, 'your college')}, ${d.batch}`;
  const tries = [
    `${hello(person)} I am ${me} (${from}), applying for ${role}. ${sentence(proof)} ${ask}`,
    `${hello(person)} I am ${me} (${from}), applying for ${role}. ${ask} I can send my resume and the job link.`,
    `${hello(person)} I am ${me} (${from}), applying for ${role}. ${ask}`,
    `${hello(person)} I am ${me}, applying for ${role}. ${ask}`,
    `${hello(person)} I am applying for a role at ${tidy(t.company)}. ${ask}`,
  ].map(tidy);
  return tries.find((x) => x.length <= NOTE_MAX) ?? tries[tries.length - 1].slice(0, NOTE_MAX);
}

export const followUp = (name: string, t: Pick<Target, 'title' | 'company'>, person: string) =>
  `${hello(person)}\n\nA quick follow-up on my note about ${tidy(t.title)} at ${tidy(t.company)}. Would you be open to referring me, or is there a teammate I should ask instead?\n\nThank you,\n${or(name, 'your name')}`;

const TEAMS: [RegExp, string][] = [
  [/\b(talent|recruit\w*|human resources?|hr|people)\b/i, 'talent acquisition'],
  [/\bproduct (manag\w*|owner)\b|\bapm\b/i, 'product manager'],
  [/\b(ui|ux|product design\w*|design(er)?)\b/i, 'designer'],
  [/\bmachine learning\b|\bml\b|\bai\b|\bdata scien\w*/i, 'data scientist'],
  [/\bdata engineer\w*/i, 'data engineer'],
  [/\b(devops|sre|site reliability|cloud)\b/i, 'devops engineer'],
  [/\b(qa|test(ing)?|quality)\b/i, 'test engineer'],
  [/\banalyst\b|\banalytics\b/i, 'analyst'],
  [/\b(sde|swe|software|back.?end|front.?end|full.?stack|web|android|ios|developer|programmer)\b/i, 'software engineer'],
  [/\b(marketing|growth|social media|content)\b/i, 'marketing'],
  [/\b(finance|account\w*)\b/i, 'finance'],
];
/** What people in the team call themselves, from the title of the opening. */
export function teamOf(title: string) {
  const known = TEAMS.find(([re]) => re.test(title));
  if (known) return known[1];
  return tidy(title.replace(/\(.*?\)|\[.*?\]|\b20\d\d\b/g, ' ').replace(/\b(intern(ship)?|trainee|graduate|fresher|apprentice|associate|junior|jr|new grad|entry level|[iv]+|\d)\b\.?/gi, ' ').replace(/[^\p{L}\p{N}&+# ]/gu, ' '));
}

const linkedin = (kind: 'content' | 'people', words: string, more: Record<string, string> = {}) =>
  `https://www.linkedin.com/search/results/${kind}/?${new URLSearchParams({ keywords: words, ...more })}`;
const quote = (s: string) => `"${tidy(s.replace(/"/g, ' '))}"`;
export const findPosts = (company: string) => linkedin('content', `${quote(company)} referral`, { sortBy: '"date_posted"' });
export const findTeam = (company: string, title: string) => linkedin('people', `${quote(company)} ${teamOf(title)}`.trim());
export const findSeniors = (company: string, college: string) => linkedin('people', `${quote(company)} ${quote(college)}`);

const enc = encodeURIComponent;
export const gmailLink = (to: string, about: string, body: string) => `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(to.trim())}&su=${enc(about)}&body=${enc(body)}`;
export const mailLink = (to: string, about: string, body: string) => `mailto:${enc(to.trim()).replace('%40', '@')}?subject=${enc(about)}&body=${enc(body.replace(/\n/g, '\r\n'))}`;
