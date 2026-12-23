// Finds the full description of one opening, for the fit check. The text comes
// from the employer's own list or page. Nothing here is shown to a visitor.
import { BOARDS, SYSTEMS, boardJobs, plain } from './boards.js';
import { getFeed } from './feed.js';

const MAX_PAGE = 2_000_000;
const MAX_TEXT = 12_000;
const MIN_TEXT = 400;
const KEEP_MS = 60 * 60_000;
/** Leaves the rest of the server's minute for the comparison itself. */
const PATIENCE_MS = 9_000;

/** @typedef {{id: string, title: string, company: string | null, applyUrl: string, official: boolean, batches: number[], openToAll: boolean, eligibility: string | null, location: string | null, kind: string}} Role */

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
  // Some companies show Greenhouse roles on their own site.
  const id = url.searchParams.get('gh_jid');
  const board = id && /^\d+$/.test(id) ? BOARDS.find((b) => b.system === 'greenhouse' && (host === b.site || host.endsWith(`.${b.site}`))) : null;
  return board && id ? { system: 'greenhouse', token: board.token, id } : null;
}

/** @param {{system: string, token: string, id: string}} at @param {typeof fetch} fetcher */
async function fromBoard({ system, token, id }, fetcher) {
  if (system === 'lever' || system === 'ashby') return (await SYSTEMS[system].list(token, fetcher)).find((p) => p.id === id)?.text ?? '';
  return SYSTEMS[system].text(token, id, fetcher);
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

/** The description inside a page: the part made for search engines, or else the visible text. @param {string} html */
export function describe(html) {
  for (const [, raw] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const found = [JSON.parse(raw)].flat().flatMap((x) => [x, ...(Array.isArray(x?.['@graph']) ? x['@graph'] : [])])
        .find((x) => [x?.['@type']].flat().includes('JobPosting'));
      if (!found) continue;
      const text = [found.description, found.qualifications, found.skills, found.experienceRequirements, found.educationRequirements]
        .filter((v) => typeof v === 'string').map(plain).join('\n').trim();
      if (text.length >= MIN_TEXT) return text;
    } catch { /* not valid JSON: try the next one */ }
  }
  const bare = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|head|nav|header|footer|form|select)\b[\s\S]*?<\/\1>/gi, ' ');
  return plain(bare.match(/<main\b[\s\S]*<\/main>/i)?.[0] ?? bare).replace(/\s*\n\s*/g, '\n').trim();
}

/** @param {Role} role @param {typeof fetch} fetcher */
async function fromPage(role, fetcher) {
  let url = new URL(role.applyUrl);
  for (let hop = 0; hop < 3; hop += 1) {
    if (url.protocol !== 'https:' || url.port || url.username) return '';
    const res = await fetcher(url.href, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (compatible; link-check)', accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel();
      const next = new URL(res.headers.get('location') ?? '', url);
      // Only within the same site, so a page cannot send this server elsewhere.
      if (next.hostname.replace(/^www\./, '') !== url.hostname.replace(/^www\./, '')) return '';
      url = next;
      continue;
    }
    if (!res.ok || !/text\/html/.test(res.headers.get('content-type') ?? '')) { await res.body?.cancel(); return ''; }
    return describe(await readSome(res));
  }
  return '';
}

/** @param {Role} role @param {typeof fetch} fetcher */
async function look(role, fetcher) {
  const at = boardOf(new URL(role.applyUrl));
  const board = async () => (at ? plain(await fromBoard(at, fetcher)).trim() : '');
  const page = () => fromPage(role, fetcher);
  // Two systems only hand out a company's whole list, which is slow, so there the job's own page goes first.
  for (const way of at?.system === 'lever' || at?.system === 'ashby' ? [page, board] : [board, page]) {
    try { const text = await way(); if (text.length >= MIN_TEXT) return text.slice(0, MAX_TEXT); } catch { /* the other way may still answer */ }
  }
  return null;
}

/** The description, or null when the site does not let us read it in time. @param {Role} role @param {typeof fetch} [fetcher] @returns {Promise<string | null>} */
export async function jobText(role, fetcher = fetch) {
  const kept = memory.get(role.id);
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.text;
  if (!role.official) return null;
  /** @type {NodeJS.Timeout | undefined} */
  let timer;
  const text = await Promise.race([look(role, fetcher), new Promise((/** @type {(v: null) => void} */ done) => { timer = setTimeout(() => done(null), PATIENCE_MS); })]).finally(() => clearTimeout(timer));
  if (!text) return null;
  if (memory.size >= 100) memory.delete(/** @type {string} */ (memory.keys().next().value));
  memory.set(role.id, { at: Date.now(), text });
  return text;
}
