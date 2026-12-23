// Finds the full description of one opening, for the fit check. The text comes
// from the employer's own list or page. Nothing here is shown to a visitor.
import { BOARDS, SYSTEMS, boardJobs, plain } from './boards.js';
import { resolveCompany } from './companies.js';
import { getFeed } from './feed.js';

const MAX_PAGE = 2_000_000;
const MAX_TEXT = 12_000;
const MIN_TEXT = 400;
const KEEP_MS = 60 * 60_000;
/** Nobody waits longer than this for a slow job site. */
const PATIENCE_MS = 9_000;

/** @typedef {{id: string, title: string, company: string | null, applyUrl: string, official: boolean, batches: number[], openToAll: boolean, eligibility: string | null, companySlug?: string | null, location: string | null, kind: string}} Role */

/** Job sites that publish each opening in full for everyone. Other sites that are not the employer's own are never opened. */
const OPEN_SITES = new Set(['jobs.micro1.ai', 'jobs.deel.com', 'work.mercor.com', 't.mercor.com', 'unstop.com']);
/** The only moves to another site that are followed: the same company's newer or longer address. */
const MOVES = new Set(['amazon.jobs>atoz.amazon', 't.mercor.com>work.mercor.com']);
/** Sites whose rules forbid automated reading. They are never opened, whatever a role says. */
const CLOSED_SITES = /(^|\.)linkedin\.com$/;
const bare = (/** @type {string} */ host) => host.toLowerCase().replace(/^www\./, '');

/** @type {Map<string, {at: number, text: string}>} */
const memory = new Map();
export const forgetJobTexts = () => memory.clear();

/** A role from the live list. The address always comes from here, never from the visitor. @param {import('./db.js').Database} db @param {string} id @param {typeof fetch} [fetcher] @returns {Promise<Role | null>} */
export async function findRole(db, id, fetcher = fetch) {
  const { rows } = await db.query("select j from feed_copy, jsonb_array_elements(body->'jobs') j where feed_copy.id = 1 and saved_at > now() - interval '2 days' and j->>'id' = $1 limit 1", [id]);
  if (rows[0]) return rows[0].j;
  // The saved copy is up to ten minutes old, so a brand new role is looked up in the list itself.
  const feed = await getFeed({ fetcher, more: () => boardJobs(db) }).catch(() => null);
  return feed?.jobs.find((j) => j.id === id) ?? null;
}

/** Which hiring system holds this opening, when its address says so. @param {URL} url */
export function boardOf(url) {
  const [first, second, third] = url.pathname.split('/').filter(Boolean);
  const host = url.hostname.replace(/^www\./, '');
  const safe = (/** @type {string | undefined} */ s) => (s && /^[\w.-]{1,80}$/.test(s) && !/^\.+$/.test(s) ? s : null);
  if (host === 'jobs.smartrecruiters.com') { const id = second?.match(/^\d+/)?.[0]; return safe(first) && id ? { system: 'smartrecruiters', token: first, id } : null; }
  if (host === 'jobs.lever.co') return safe(first) && safe(second) ? { system: 'lever', token: first, id: second } : null;
  if (host === 'jobs.ashbyhq.com') return safe(first) && safe(second) ? { system: 'ashby', token: first, id: second } : null;
  if (/^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(host) && second === 'jobs' && /^\d+$/.test(third ?? '')) return safe(first) ? { system: 'greenhouse', token: first, id: third } : null;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.oraclecloud\.com$/.test(host)) {
    const [, site, job] = url.pathname.match(/\/sites\/([\w-]{1,60})\/(?:job|requisitions\/preview)\/(\d{1,20})(?:\/|$)/) ?? [];
    return job ? { system: 'oracle', token: `${host}/${site}`, id: job } : null;
  }
  if (host === 'unstop.com') { const n = url.pathname.match(/-(\d{4,12})\/?$/)?.[1]; return n ? { system: 'unstop', token: 'unstop', id: n } : null; }
  // Some companies show Greenhouse roles on their own site.
  const id = url.searchParams.get('gh_jid') ?? url.pathname.match(/(?:^|[/.-])(\d{6,12})\/?$/)?.[1];
  const board = id && /^\d+$/.test(id) ? BOARDS.find((b) => b.system === 'greenhouse' && (host === b.site || host.endsWith(`.${b.site}`))) : null;
  return board && id ? { system: 'greenhouse', token: board.token, id } : null;
}

/** @param {{system: string, token: string, id: string}} at @param {typeof fetch} fetcher */
async function fromBoard({ system, token, id }, fetcher) {
  if (system === 'lever' || system === 'ashby') return (await SYSTEMS[system].list(token, fetcher)).find((p) => p.id === id)?.text ?? '';
  if (system === 'oracle') {
    const [host, site] = token.split('/');
    const [job] = (await json(`https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${id}%22,siteNumber=${site}`, fetcher)).items ?? [];
    return [job?.ExternalDescriptionStr, job?.ExternalResponsibilitiesStr, job?.ExternalQualificationsStr].filter((v) => typeof v === 'string').join('\n');
  }
  if (system === 'unstop') return (await json(`https://unstop.com/api/public/competition/${id}`, fetcher)).data?.competition?.details ?? '';
  return SYSTEMS[system].text(token, id, fetcher);
}

/** @param {string} url @param {typeof fetch} fetcher @returns {Promise<any>} */
async function json(url, fetcher) {
  const res = await fetcher(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)', accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!res.ok) { await res.body?.cancel(); throw new Error(`answered ${res.status}`); }
  return JSON.parse(await readSome(res));
}

const squash = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/** The same opening in the employer's own public list, for a link to a site that cannot be read. @param {Role} role @param {typeof fetch} fetcher */
async function fromEmployer(role, fetcher) {
  const board = role.companySlug && BOARDS.find((b) => resolveCompany(b.name).slug === role.companySlug);
  if (!board) return '';
  const same = (await SYSTEMS[board.system].list(board.token, fetcher)).filter((p) => squash(p.title) === squash(role.title));
  // Two openings with one name may ask for different things, so neither is used.
  if (same.length !== 1) return '';
  return same[0].text || SYSTEMS[board.system].text(board.token, same[0].id, fetcher);
}

/** At most `MAX_PAGE` characters, however long the page says it is. @param {Response} res */
async function readSome(res) {
  if (!res.body) return '';
  const decoder = new TextDecoder();
  let out = '';
  for await (const chunk of /** @type {AsyncIterable<Uint8Array>} */ (/** @type {unknown} */ (res.body))) {
    out += decoder.decode(chunk, { stream: true });
    if (out.length > MAX_PAGE) break; // leaving the loop also ends the download
  }
  return out;
}

/** Descriptions that a page keeps inside its scripts, for its own code to show. @param {string} html @returns {any[]} */
function insideScripts(html) {
  const out = [];
  for (const [, raw] of html.matchAll(/<script[^>]*>self\.__next_f\.push\((\[1,"[\s\S]*?"\])\)<\/script>/g)) {
    if (!raw.includes('JobPosting')) continue;
    try { out.push(JSON.parse(JSON.parse(raw)[1])); } catch { /* only a piece of something else */ }
  }
  const from = html.indexOf('__staticRouterHydrationData = JSON.parse(');
  const to = from < 0 ? -1 : html.indexOf(');</script>', from);
  if (to > 0) {
    try {
      const job = JSON.parse(JSON.parse(html.slice(html.indexOf('(', from) + 1, to))).loaderData?.jobDetails?.jobsData;
      const parts = [job?.jobSummary, job?.description, job?.responsibilities, job?.minimumQualifications && `Minimum qualifications\n${job.minimumQualifications}`, job?.preferredQualifications && `Preferred qualifications\n${job.preferredQualifications}`];
      out.push({ '@type': 'JobPosting', description: parts.filter((v) => typeof v === 'string').join('\n') });
    } catch { /* the page has changed */ }
  }
  return out;
}

/** The description inside a page: the part made for search engines, or else the visible text. @param {string} html */
export function describe(html) {
  const told = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const raw of [...told, ...insideScripts(html)]) {
    try {
      const found = [typeof raw === 'string' ? JSON.parse(raw) : raw].flat().flatMap((x) => [x, ...(Array.isArray(x?.['@graph']) ? x['@graph'] : [])])
        .find((x) => [x?.['@type']].flat().includes('JobPosting'));
      if (!found) continue;
      const text = [found.description, found.qualifications, found.skills, found.experienceRequirements, found.educationRequirements]
        .filter((v) => typeof v === 'string').map(plain).join('\n').trim();
      if (text.length >= MIN_TEXT) return text;
    } catch { /* not valid JSON: try the next one */ }
  }
  const shown = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|head|nav|header|footer|form|select)\b[\s\S]*?<\/\1>/gi, ' ');
  return plain(shown.match(/<main\b[\s\S]*<\/main>/i)?.[0] ?? shown).replace(/\s*\n\s*/g, '\n').trim();
}

/** @param {URL} first @param {typeof fetch} fetcher */
async function fromPage(first, fetcher) {
  let url = first;
  for (let hop = 0; hop < 3; hop += 1) {
    if (url.protocol !== 'https:' || url.port || url.username) return '';
    const res = await fetcher(url.href, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)', accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel();
      const next = new URL(res.headers.get('location') ?? '', url);
      // Only within the same site or to a known new address, so a page cannot send this server elsewhere.
      if (bare(next.hostname) !== bare(url.hostname) && !MOVES.has(`${bare(url.hostname)}>${bare(next.hostname)}`)) return '';
      url = next;
      continue;
    }
    if (!res.ok || !/text\/html/.test(res.headers.get('content-type') ?? '')) { await res.body?.cancel(); return ''; }
    return describe(await readSome(res));
  }
  return '';
}

const fits = (/** @type {string} */ text) => (text.length >= MIN_TEXT ? text.slice(0, MAX_TEXT) : null);

/** @param {Role} role @param {typeof fetch} fetcher */
async function look(role, fetcher) {
  let url = new URL(role.applyUrl);
  // A shop-window link names the real page inside itself.
  const inner = url.hostname === 'redirect.viglink.com' ? url.searchParams.get('u') : null;
  if (inner && URL.canParse(inner)) url = new URL(inner);
  if (CLOSED_SITES.test(url.hostname) || !(role.official || OPEN_SITES.has(bare(url.hostname)))) return fromEmployer(role, fetcher).then((t) => fits(plain(t).trim())).catch(() => null);
  const at = boardOf(url);
  const board = async () => (at ? plain(await fromBoard(at, fetcher)).trim() : '');
  const page = () => fromPage(url, fetcher);
  const employer = async () => plain(await fromEmployer(role, fetcher)).trim();
  // Two systems only hand out a company's whole list, which is slow, so there the job's own page goes first.
  for (const way of at?.system === 'lever' || at?.system === 'ashby' ? [page, board] : [board, page, employer]) {
    try { const text = fits(await way()); if (text) return text; } catch { /* the other way may still answer */ }
  }
  return null;
}

/** The description, or null when the site does not let us read it in time. @param {Role} role @param {typeof fetch} [fetcher] @returns {Promise<string | null>} */
export async function jobText(role, fetcher = fetch) {
  const kept = memory.get(role.id);
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.text;
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const text = await Promise.race([look(role, fetcher), new Promise((/** @type {(v: null) => void} */ done) => { timer = setTimeout(() => done(null), PATIENCE_MS); })]).finally(() => clearTimeout(timer));
  if (!text) return null;
  if (memory.size >= 100) memory.delete(/** @type {string} */ (memory.keys().next().value));
  memory.set(role.id, { at: Date.now(), text });
  return text;
}
