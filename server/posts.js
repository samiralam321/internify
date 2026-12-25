// Turns free-form job posts from public pages into structured roles. No login is needed.
import { COMPANIES, hostBelongsTo, resolveCompany } from './companies.js';

const DAY = 86_400_000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// Community, chat and social links that appear in posts but are never an application page.
const NOT_APPLY = /(^|\.)(t\.me|telegram\.me|telegram\.org|whatsapp\.com|wa\.me|linktr\.ee|youtube\.com|youtu\.be|instagram\.com|facebook\.com|x\.com|twitter\.com|topmate\.io)$/;
const GENERIC_LABEL = /^(?:apply(?:ing)?|application|registration|register|link|official|here|now|click|to|form|website|url|job|\W)+$/i;

export function decodeEntities(/** @type {string} */ s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code) => {
    if (code[0] !== '#') return ENTITIES[/** @type {keyof typeof ENTITIES} */ (code.toLowerCase())] ?? all;
    const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
}

/**
 * Split a public page into plain-text posts.
 * @param {string} html
 */
export function extractPosts(html) {
  const posts = [];
  for (const block of html.split(/class="[a-z]+_widget_message_wrap\b/).slice(1)) {
    if (/\bservice_message\b/.test(block)) continue;
    const ref = block.match(/data-post="([\w]+)\/(\d+)"/);
    const time = block.match(/<time[^>]*datetime="([^"]+)"/);
    const body = block.match(/js-message_text"[^>]*>([\s\S]*?)<\/div>/);
    if (!ref || !time || !body) continue;
    const text = decodeEntities(
      body[1]
        .replace(/<br\s*\/?>/gi, '\n')
        // Long link text is shortened on the page, so always keep the real href.
        .replace(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
          const plain = label.replace(/<[^>]+>/g, '');
          return /^https?:/i.test(href) ? (/^(https?:|www\.)/i.test(plain) || !plain ? href : `${plain} ${href}`) : plain;
        })
        .replace(/<[^>]+>/g, ''),
    )
      // Some posts style text with maths-alphabet letters and invisible joiners.
      .normalize('NFKC')
      .replace(/[\u200b-\u200f\u2060-\u206f\ufeff]/g, '');
    posts.push({ source: ref[1], messageId: Number(ref[2]), postedAt: new Date(time[1]).toISOString(), text });
  }
  return posts;
}

/** @param {string} text @param {Date} posted @returns {string | null} ISO date (end of day, India) */
export function parseDeadline(text, posted) {
  const pick = (/** @type {number} */ d, /** @type {number} */ m, /** @type {number | null} */ y) => {
    if (d < 1 || d > 31 || m < 0 || m > 11) return null;
    let year = y ?? posted.getUTCFullYear();
    if (y !== null && y < 100) year = 2000 + y;
    // 23:59 IST
    let at = Date.UTC(year, m, d, 18, 29, 59);
    if (y === null && at < posted.getTime() - 60 * DAY) at = Date.UTC(year + 1, m, d, 18, 29, 59);
    return new Date(at).toISOString();
  };
  const mon = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
  /** @type {string | null} */
  let last = null;
  // The last date in a range is the closing date.
  const re = new RegExp(
    `(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${mon}\\.?,?\\s*(\\d{4})?|${mon}\\.?\\s*(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:,?\\s*(\\d{4}))?|(\\d{1,2})[/.-](\\d{1,2})[/.-](\\d{2,4})`,
    'gi',
  );
  for (const m of text.matchAll(re)) {
    let value = null;
    if (m[2]) value = pick(+m[1], MONTHS.indexOf(m[2].toLowerCase()), m[3] ? +m[3] : null);
    else if (m[4]) value = pick(+m[5], MONTHS.indexOf(m[4].toLowerCase()), m[6] ? +m[6] : null);
    else if (m[7]) value = pick(+m[7], +m[8] - 1, +m[9]);
    if (value) last = value;
  }
  return last;
}

/**
 * Rough monthly value in rupees, used only to sort. The post's own wording is what people see.
 * @param {string} pay
 */
export function monthlyRupees(pay) {
  const text = pay.replace(/,/g, '').toLowerCase();
  const nums = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(k\b|lakhs?|lacs?|lpa|l\b|cr(?:ore)?s?)?/g)].map((m) => ({ n: +m[1], u: m[2] ?? '' }));
  if (!nums.length) return null;
  const lastUnit = [...nums].reverse().find((x) => x.u)?.u ?? '';
  const values = nums.map(({ n, u }) => {
    const unit = u || (n < 1000 ? lastUnit : '');
    if (unit === 'k') return n * 1e3;
    if (/^(l|lakh|lac|lpa)/.test(unit)) return n * 1e5;
    if (/^cr/.test(unit)) return n * 1e7;
    return n;
  });
  let top = Math.max(...values.slice(0, 2));
  if (/\$|usd/.test(text)) top *= 85;
  if (/hour|\/\s*hr/.test(text)) return Math.round(top * 160);
  if (/lpa|year|annum|\/\s*yr|ctc/.test(text)) return Math.round(top / 12);
  return Math.round(top);
}

const FIELD = {
  company: /^(?:company|organi[sz]ation)(?: name)?$/i,
  role: /^(?:role|position|job role|job title|profile|title)$/i,
  challenge: /^(?:challenge|hackathon|contest|competition|program(?:me)?|event)(?: name)?$/i,
  batch: /^(?:eligible )?(?:batch(?:es)?|eligibility|graduation year|year)$/i,
  degree: /^(?:qualifications?|degree|education)$/i,
  experience: /^experience(?: required)?$/i,
  pay: /^(?:expected )?(?:stipend|salary|ctc|pay|package|compensation)(?: expect?e?d)?(?: range)?$/i,
  rewards: /^(?:rewards?|prizes?|perks)$/i,
  location: /^(?:job )?locations?$/i,
  duration: /^(?:internship )?duration$/i,
  deadline: /^(?:last date(?: to apply)?|deadline|registration closes|apply by|apply before|event timeline|closes(?: on)?)$/i,
};

function readFields(/** @type {string[]} */ lines) {
  /** @type {Partial<Record<keyof typeof FIELD, string>>} */
  const out = {};
  for (const line of lines) {
    const clean = line.replace(/^[^\p{L}\p{N}]+/u, '').replace(/\*/g, '');
    const m = clean.match(/^([\p{L} ]{3,28}?)\s*:\s*(.*)$/u);
    if (m) {
      for (const key of /** @type {(keyof typeof FIELD)[]} */ (Object.keys(FIELD))) {
        if (!out[key] && FIELD[key].test(m[1].trim()) && m[2].trim()) out[key] = m[2].trim();
      }
    }
    // "Salary: X | Location: Remote" and "Multiple Role, Location: Remote"
    const inline = clean.match(/[|,]\s*location\s*:\s*([^|,]+)/i);
    if (inline && !out.location) out.location = inline[1].trim();
  }
  if (out.pay) out.pay = out.pay.split(/\s*\|\s*(?=\w+\s*:)/)[0].trim();
  return out;
}

const tidy = (/** @type {string} */ s) =>
  s.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').replace(/^[\s\d.)•:-]+(?=\p{L})/u, '').replace(/[\s:,.|-]+$/, '').trim();

// Words that can stand before "hiring" without naming anyone.
const NOT_A_COMPANY = /^(?:(?:we|we're|are|now|urgent(?:ly)?|immediate|mass|off|on|campus|remote|direct|walk-?in|multiple|many|top|big|tech|mnc|companies|company|startups?|freshers?|interns?|internships?|jobs?|new)\W*)+$/i;
const CONTEST = /\b(hackathon|quiz|bootcamp|contest|challenge|scholarship|crucible|olympiad)\b/i;
// Free classes and sign-up drives dressed up as job posts.
const ADVERT = /\b(?:free|attend(?:ing)?|join)\b.{0,60}\bwebinar\b|\bwebinar worth\b|\bmass hiring is coming\b/i;
const CLOSED = /^\W*(?:(?:edit|update)\W+)?(?:(?:the )?(?:applications?|registrations?|form|link|role|job|position|hiring)\s+)?(?:(?:is|are|has been|now)\s+)*closed\W*$/i;

function readHeadline(/** @type {string} */ line) {
  const head = tidy(line.replace(/,?\s*location\s*:.*$/i, '').replace(/\*/g, ''));
  let m = head.match(/^(.{2,60}?)\s+(?:is|are)\s+(?:now\s+)?hiring\b\s*(?:for\b)?\s*:?\s*(.*)$/i);
  if (m) return { company: NOT_A_COMPANY.test(m[1].replace(/^[^\p{L}\p{N}]+/u, '')) ? '' : m[1], role: m[2] };
  m = head.match(/^(.{3,100}?)\s+hiring\s+at\s+(.{2,60})$/i);
  if (m) return { company: m[2], role: m[1] };
  // "Cisco Hiring Software Engineer", "Nasdaq Off Campus Hiring"
  m = head.match(/^(.{2,60}?)\s+((?:(?:mass|off[- ]?campus|campus)\s+)*)hiring\b\s*:?\s*(.*)$/i);
  if (m && (m[2] || m[3])) return { company: NOT_A_COMPANY.test(m[1]) ? '' : m[1], role: m[3] };
  // "Goldman Sachs Summer Analyst Program". Contests are left alone: a company in their name may not be the host.
  const words = head.split(' ');
  for (let n = Math.min(3, words.length - 1); n > 0 && !CONTEST.test(head); n -= 1) {
    const known = resolveCompany(words.slice(0, n).join(' '));
    if (known.known) return { company: known.name, role: words.slice(n).join(' ') };
  }
  return { company: '', role: head };
}

/** The fewest years a post asks for. Freshers may always apply when they are named. */
function yearsNeeded(/** @type {string} */ text) {
  if (/fresher|graduate|student/i.test(text)) return 0;
  return Number(text.match(/\d+/)?.[0] ?? 0);
}

/** What a post says about degree and experience, for when it names no batch. */
function whoCanApply(/** @type {string | undefined} */ degree, /** @type {string | undefined} */ experience) {
  const known = [degree, experience && (/\d/.test(experience) ? `${experience.replace(/[()]/g, '')} of experience` : experience)]
    .map((s) => s?.replace(/\s*\/\s*/g, ' / ').replace(/\s+/g, ' ').trim())
    .filter((s) => s && !/not (?:disclosed|mentioned|specified)/i.test(s));
  return known.length ? known.join(', ').slice(0, 200) : null;
}

/** @param {string} text @returns {{years: number[], all: boolean}} */
export function parseBatches(text) {
  const years = [...new Set([...text.matchAll(/\b(20[2-3]\d)\b/g)].map((m) => +m[1]))].sort();
  return { years, all: years.length === 0 && /\b(all|any|open)\b/i.test(text) };
}

export function kindOf(/** @type {string} */ title, /** @type {string} */ pay, /** @type {boolean} */ isChallenge) {
  if (isChallenge || CONTEST.test(title)) return 'challenge';
  if (/\b(intern|interns|internship|apprentice|apprenticeship|trainee|student researcher|summer analyst)\b/i.test(title)) return 'internship';
  if (/\/\s*(hour|hr)\b|per hour/i.test(pay)) return 'contract';
  return 'fulltime';
}

/**
 * Turn one post into zero or more roles. Greetings, promotions and posts
 * without an application link return an empty list.
 * @param {{source: string, messageId: number, postedAt: string, text: string}} post
 */
export function parsePost(post) {
  const posted = new Date(post.postedAt);
  let lines = post.text.split('\n').map((l) => l.trim()).filter(Boolean);
  let closingSoon = false;
  lines = lines.filter((l) => {
    if (/\b(hours?|days?|minutes?)\s+left\b|last day to (apply|register)|deadline is near/i.test(l) && !/https?:/.test(l)) {
      closingSoon = true;
      return false;
    }
    return !/join (our|now)|do share this/i.test(l);
  });

  // Collect application links with the best label available for each.
  /** @type {{url: string, label: string, at: number}[]} */
  const links = [];
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/https?:\/\/[^\s<>"']+/g)) {
      const raw = m[0].replace(/[),.;]+$/, '');
      let url;
      try { url = new URL(raw); } catch { continue; }
      if (NOT_APPLY.test(url.hostname.toLowerCase()) || url.username) continue;
      const before = line.slice(0, m.index);
      const label = GENERIC_LABEL.test(before) ? '' : tidy(before);
      // A bare URL with no wording at all is chatter, not an application link.
      if (!before.trim()) continue;
      if (!links.some((x) => x.url === url.href)) links.push({ url: url.href, label, at: i });
    }
  });
  if (!links.length || !lines.length || lines.some((l) => ADVERT.test(l))) return [];

  const f = readFields(lines);
  const firstLine = lines.find((l) => !/https?:/.test(l)) ?? '';
  const head = readHeadline(firstLine);
  const isChallenge = Boolean(f.challenge);
  const companyRaw = f.company || head.company;
  const baseTitle = f.role || f.challenge || head.role;
  // Needs either a labelled structure or a hiring headline to count as a role.
  const structured = Boolean(f.company || f.role || f.challenge || head.company || f.batch || f.pay);
  if (!structured) return [];

  // An owner may edit a post to say "Closed". It then counts as past its last date,
  // which also takes down the same opening posted elsewhere without a date.
  const closed = lines.some((l) => CLOSED.test(l));
  const listed = lines.filter((l) => /^[-•]\s*\p{L}/u.test(l));
  const allInterns = listed.length > 0 && listed.every((l) => /\bintern/i.test(l));
  const multi = links.length > 1;
  const jobs = [];
  for (let k = 0; k < links.length; k += 1) {
    const link = links[k];
    const from = k === 0 ? 0 : links[k - 1].at + 1;
    const section = lines.slice(from, link.at + 1);
    let title = link.label;
    if (!title && multi) {
      const numbered = section.find((l) => /^\d+[.)]\s*\D/.test(l));
      if (numbered) title = tidy(numbered);
    }
    // In a numbered list each entry can carry its own pay and batch lines.
    const own = multi ? { ...f, ...readFields(section) } : f;
    title = (title || baseTitle || '').replace(/^for\s+/i, '');
    let remote = /\bremote\b|work from home/i.test(`${title} ${own.location ?? ''}`);
    title = title.replace(/\s*\((?:remote)\)\s*/i, ' ').trim();
    if (!title || /^multiple roles?$/i.test(title)) title = 'Multiple roles';
    const company = companyRaw ? resolveCompany(tidy(companyRaw)) : null;
    if (!company && !isChallenge && !own.pay && !own.batch) continue;
    if (!own.batch && yearsNeeded(own.experience ?? '') >= 3) continue; // not a role for students or new graduates
    // Some posts leave out that only PhD students can apply, though the job's own address says so.
    if (/[-_/]ph-?d[-_/]/i.test(new URL(link.url).pathname) && !/\bph\.?d\b/i.test(title)) title += ' (PhD)';
    const batches = parseBatches(own.batch ?? '');
    const pay = own.pay ?? '';
    const deadline = closed ? post.postedAt : own.deadline
      ? parseDeadline(own.deadline, posted)
      : closingSoon ? new Date(posted.getTime() + DAY).toISOString() : null;
    jobs.push({
      id: `${post.source.toLowerCase()}-${post.messageId}${multi ? `-${k + 1}` : ''}`,
      title: title.slice(0, 140),
      company: company?.name ?? null,
      companySlug: company?.slug ?? null,
      kind: kindOf(title === 'Multiple roles' ? (allInterns ? 'intern' : firstLine) : title, pay, isChallenge),
      batches: batches.years,
      openToAll: batches.all,
      eligibility: own.batch ?? whoCanApply(own.degree, own.experience),
      pay: pay || null,
      payMonthly: pay ? monthlyRupees(pay) : null,
      rewards: f.rewards ?? null,
      location: own.location ?? (remote ? 'Remote' : null),
      remote,
      duration: own.duration ?? null,
      deadline,
      closingSoon,
      applyUrl: link.url,
      applyHost: new URL(link.url).hostname.replace(/^www\./, ''),
      official: false,
      postedAt: post.postedAt,
      firstPostedAt: post.postedAt,
      source: post.source,
    });
  }
  return jobs;
}

/** @typedef {ReturnType<typeof parsePost>[number]} Job */

/** Drop tracking noise so the same opening posted twice is recognised. */
export function linkKey(/** @type {string} */ href) {
  const u = new URL(href);
  for (const k of [...u.searchParams.keys()]) {
    if (/^(utm_|ref|referral|source|src|gh_src|fbclid|gclid|trk|uapp)/i.test(k)) u.searchParams.delete(k);
  }
  u.searchParams.sort();
  return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.search}`.toLowerCase();
}

/**
 * Newest first, one entry per opening, nothing expired or stale.
 * @param {Job[]} jobs
 * @param {{now: number, maxAgeDays: number}} opts
 */
export function curate(jobs, { now, maxAgeDays }) {
  const seen = new Map();
  for (const job of [...jobs].sort((a, b) => b.postedAt.localeCompare(a.postedAt))) {
    const key = linkKey(job.applyUrl);
    const newer = seen.get(key);
    if (!newer) { seen.set(key, { ...job }); continue; }
    // Same opening posted again: keep the newest post, fill gaps from the older one.
    if (job.postedAt < newer.firstPostedAt) newer.firstPostedAt = job.postedAt;
    for (const k of /** @type {const} */ (['pay', 'payMonthly', 'location', 'duration', 'deadline', 'eligibility', 'company', 'companySlug'])) {
      if (newer[k] === null) newer[k] = job[k];
    }
    if (!newer.batches.length && !newer.openToAll) { newer.batches = job.batches; newer.openToAll = job.openToAll; }
  }
  return [...seen.values()].filter((j) => {
    if (j.deadline && Date.parse(j.deadline) < now) return false;
    return now - Date.parse(j.postedAt) < maxAgeDays * DAY;
  });
}

export const ATS = /(^|\.)(lever\.co|greenhouse\.io|ashbyhq\.com|myworkdayjobs\.com|eightfold\.ai|keka\.com|freshteam\.com|zohorecruit\.com|smartrecruiters\.com|workable\.com|icims\.com|oraclecloud\.com|successfactors\.com|darwinbox\.in|darwinbox\.com)$/;

// Forms and pages that anyone can put up, even though a company owns the domain.
export const ANYONE_CAN_PUBLISH = /^(docs|forms|sites|drive|groups)\.google\.com$|(^|\.)(github\.io|forms\.office\.com|forms\.microsoft\.com|forms\.gle)$|^(www\.)?linkedin\.com$/;

/**
 * For a company we know, only its real domains count: "google-careers.xyz" is
 * not Google. For others, the site's name must be exactly the company's name.
 */
function ownSite(/** @type {string} */ host, /** @type {string | null} */ slug) {
  if (!slug) return false;
  if (COMPANIES.some((c) => c.slug === slug)) return hostBelongsTo(host, slug);
  const token = slug.replace(/-/g, '');
  const parts = host.split('.');
  // Skip the "co" in names like acme.co.in.
  const at = parts.length > 2 && /^(co|com|org|net)$/.test(parts[parts.length - 2]) ? -3 : -2;
  const root = (parts.at(at) ?? '').replace(/-/g, '');
  return token.length > 2 && (root === token || `${root}${parts.at(-1)}` === token);
}

/** Label where the apply button really goes once short links are followed. */
export function labelDestination(/** @type {Job} */ job, /** @type {string} */ finalUrl) {
  const url = new URL(finalUrl);
  // Affiliate wrappers name their destination in the address; show that instead.
  const wrapped = url.hostname === 'redirect.viglink.com' ? url.searchParams.get('u') : null;
  const target = wrapped && /^https?:\/\//i.test(wrapped) && URL.canParse(wrapped) ? new URL(wrapped) : url;
  const host = target.hostname.toLowerCase().replace(/^www\./, '');
  return { applyUrl: finalUrl, applyHost: host, official: !ANYONE_CAN_PUBLISH.test(host) && (ownSite(host, job.companySlug) || ATS.test(host) || /\.(gov|nic)\.in$/.test(host)) };
}
