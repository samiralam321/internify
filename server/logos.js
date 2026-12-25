// Finds a real logo for a company that has no tile in the site yet.
// A wrong logo is worse than none, so one is used only when something proves
// which company it is: the company's own site or its own hiring page. A name
// alone counts only when exactly one company in the directory has it.
// Only the fixed hosts below are ever contacted, never an address from a post,
// and visitors load logos from this site, so nobody else sees who is reading.
import { createHash } from 'node:crypto';
import { compact } from './companies.js';
import { ANYONE_CAN_PUBLISH, ATS } from './posts.js';
import { SITES } from './boards.js';
import { tileFor } from './tiles.js';

const MAX_BYTES = 200_000;
const MIN_SIDE = 32;
/** New companies come first, all of them on any normal day. Known logos are renewed a few at a time. */
const NEW_PER_READ = 24;
const RENEW_PER_READ = 6;
/** How long the list waits for new logos. Slower ones are added to it when they arrive. */
const WAIT = 2500;
const AGAIN_DAYS = 7;
/** A page can be down for a moment, so a company without a logo is looked up again every hour. */
const MISSING_HOURS = 1;
/** Logos found before this were not compared for sharpness, so they are looked up once more. */
const SHARPER_SINCE = '2026-12-25T05:06:00Z';
/** A 44 pixel logo needs about this much on a phone screen. */
const SHARP = 96;

/** Sites checked by hand, for companies whose hiring page does not prove which company it is. @type {Map<string, string>} */
const CHECKED = new Map([['flex', 'flex.com'], ['synchrony', 'synchrony.com'], ['synchrony-financial', 'synchrony.com'], ['vistance-networks', 'vistancenetworks.com']]);

/** @typedef {{type: string, body: Uint8Array}} Picture */
/** @typedef {{company: string | null, companySlug: string | null, applyUrl: string, applyHost: string, official: boolean}} Role */

/** The site's name without its subdomain: jobs.acme.co.in is acme.co.in. */
export function siteOf(/** @type {string} */ host) {
  const parts = host.toLowerCase().split('.');
  const keep = parts.length > 2 && /^(co|com|org|net|gov|ac|nic|edu)$/.test(parts[parts.length - 2]) ? 3 : 2;
  return parts.slice(-keep).join('.');
}

const DOMAIN = /^(?=.{4,100}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

/** Reads the real type from the first bytes; what a server claims is not trusted. SVG is refused because it can carry scripts. @returns {Picture | null} */
export function picture(/** @type {Uint8Array} */ body) {
  const b = Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (b.length < 64 || b.length > MAX_BYTES) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return Math.min(b.readUInt32BE(16), b.readUInt32BE(20)) >= MIN_SIDE ? { type: 'image/png', body } : null;
  if (b.readUInt16BE(0) === 0xffd8) return { type: 'image/jpeg', body };
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return { type: 'image/webp', body };
  if (b.readUInt32BE(0) === 0x00000100) {
    const sizes = Array.from({ length: Math.min(b.readUInt16LE(4), 20) }, (_, i) => (6 + i * 16 < b.length ? b[6 + i * 16] || 256 : 0));
    return Math.max(0, ...sizes) >= MIN_SIDE ? { type: 'image/x-icon', body } : null;
  }
  return null;
}

/** Width and height, from the picture's own header. @param {Picture} pic @returns {[number, number]} */
export function sizeOf({ type, body }) {
  const b = Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (type === 'image/png') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (type === 'image/x-icon') {
    const side = Math.max(...Array.from({ length: Math.min(b.readUInt16LE(4), 20) }, (_, i) => (6 + i * 16 < b.length ? b[6 + i * 16] || 256 : 0)));
    return [side, side];
  }
  if (type === 'image/webp') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    if (kind === 'VP8L') return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  for (let at = 2; at + 9 < b.length && b[at] === 0xff;) {
    const mark = b[at + 1];
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return [b.readUInt16BE(at + 7), b.readUInt16BE(at + 5)];
    at += 2 + b.readUInt16BE(at + 2);
  }
  return [0, 0];
}

/** How good a picture looks in a small square. A wide one becomes tiny there. @param {Picture} pic */
function quality(pic) {
  const [w, h] = sizeOf(pic);
  const small = Math.min(w, h, SHARP);
  return Math.max(w, h) > small && Math.max(w, h) > 1.6 * Math.min(w, h) ? small * 0.4 : small;
}

async function read(/** @type {string} */ url, /** @type {typeof fetch} */ fetcher, max = MAX_BYTES) {
  // Whole pages take longer than pictures.
  const res = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(max > MAX_BYTES ? 7000 : 3000) });
  if (!res.ok || !res.body) { await res.body?.cancel(); return null; }
  const parts = [];
  let size = 0;
  for await (const part of /** @type {AsyncIterable<Uint8Array>} */ (/** @type {unknown} */ (res.body))) {
    size += part.length;
    if (size > max) return null;
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** @param {string} site @param {typeof fetch} fetcher @returns {Promise<Picture | null>} */
export async function iconOf(site, fetcher = fetch) {
  if (!DOMAIN.test(site)) return null;
  for (const url of [
    `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${site}&size=128`,
    `https://icons.duckduckgo.com/ip3/${site}.ico`,
  ]) {
    const body = await read(url, fetcher).catch(() => null);
    const found = body && picture(body);
    if (found) return found;
  }
  return null;
}

const hostOf = (/** @type {unknown} */ href) => (typeof href === 'string' && URL.canParse(href) ? new URL(href).hostname.replace(/^www\./, '') : '');

/** A contest page names its host and shows the host's logo. The names have to be the same. */
async function fromContest(/** @type {Role} */ role, /** @type {typeof fetch} */ fetcher) {
  const id = new URL(role.applyUrl).pathname.match(/-(\d{4,12})\/?$/)?.[1];
  if (!id || !role.company) return null;
  const host = JSON.parse((await read(`https://unstop.com/api/public/competition/${id}`, fetcher, 2_000_000))?.toString() ?? 'null')?.data?.competition?.organisation;
  if (typeof host?.name !== 'string' || compact(host.name) !== compact(role.company)) return null;
  const logo = /^https:\/\/d8it4huxumps7\.cloudfront\.net\/images\/[\w/.-]+$/.exec(host.logoUrl ?? '')?.[0];
  const body = logo ? await read(logo, fetcher) : null;
  return body && picture(body);
}

/** What the company put on its own hiring page. @returns {Promise<Picture | null>} */
async function fromHiringPage(/** @type {Role} */ role, /** @type {typeof fetch} */ fetcher) {
  const url = new URL(role.applyUrl);
  if (/^(www\.)?unstop\.com$/.test(url.hostname)) return fromContest(role, fetcher);
  const board = /^(?:jobs|job-boards)\.(lever\.co|ashbyhq\.com|smartrecruiters\.com|greenhouse\.io)$/.exec(url.hostname)?.[1];
  const org = board ? url.pathname.split('/')[1] ?? '' : /^([a-z0-9-]+)\.keka\.com$/.exec(url.hostname)?.[1] ?? '';
  const [a, b] = [compact(org), compact(role.company ?? '')];
  // An agency's page shows the agency's logo, so the names have to agree.
  if (!/^[\w-]{2,60}$/.test(org) || a.length < 3 || b.length < 3 || !(a.includes(b) || b.includes(a))) return null;
  if (!board) {
    const info = JSON.parse((await read(`https://${org}.keka.com/careers/api/organization/default/careerportalinfo`, fetcher))?.toString() ?? 'null');
    return iconOf(siteOf(hostOf(info?.companyWebsite)), fetcher);
  }
  const posting = board === 'smartrecruiters.com' ? `/${url.pathname.split('/')[2]?.match(/^\d+/)?.[0] ?? ''}` : '';
  const page = (await read(`https://${board === 'greenhouse.io' ? 'job-boards' : 'jobs'}.${board}/${org}${posting}`, fetcher, 2_000_000))?.toString() ?? '';
  if (board === 'smartrecruiters.com' || board === 'greenhouse.io') {
    const logo = page.match(board === 'greenhouse.io'
      ? /https:\/\/s\d+-recruiting\.cdn\.greenhouse\.io\/external_greenhouse_job_boards\/logos\/[\w/.%-]+/
      : /https:\/\/c\.smartrecruiters\.com\/sr-company-images[\w-]*\/\w+\/[\w-]*social_logo\/300x300[\w?&=;-]*/)?.[0].replaceAll('&amp;', '&');
    const body = logo ? await read(logo, fetcher) : null;
    return body && picture(body);
  }
  if (board === 'lever.co') {
    const logo = page.match(/main-header-logo"[^>]*><img[^>]*src="(https:\/\/lever-client-logos\.s3[\w.-]*\.amazonaws\.com\/[\w.-]+)"/)?.[1];
    const body = logo ? await read(logo, fetcher) : null;
    return body && picture(body);
  }
  const square = page.match(/"logoSquareImageUrl":"(https:\/\/app\.ashbyhq\.com\/api\/images\/[\w/.-]+)"/)?.[1];
  const body = square ? await read(square, fetcher).catch(() => null) : null;
  return (body && picture(body)) || iconOf(siteOf(hostOf(page.match(/"publicWebsite":"([^"]+)"/)?.[1])), fetcher);
}

/** @returns {Promise<Picture | null>} */
async function fromName(/** @type {string} */ company, /** @type {typeof fetch} */ fetcher) {
  const list = JSON.parse((await read(`https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(company)}`, fetcher))?.toString() ?? '[]');
  const same = (Array.isArray(list) ? list : []).filter((c) => typeof c?.name === 'string' && typeof c.domain === 'string' && compact(c.name) === compact(company));
  if (same.length !== 1 || compact(company).length < 4) return null;
  const site = same[0].domain.toLowerCase();
  return compact(site.split('.')[0]) === compact(company) || compact(site) === compact(company) ? iconOf(site, fetcher) : null;
}

/** @param {Role} role @param {typeof fetch} fetcher @returns {Promise<Picture | null>} */
export async function findLogo(role, fetcher = fetch) {
  const own = role.official && !ATS.test(role.applyHost);
  const known = SITES.get(role.companySlug ?? '') ?? CHECKED.get(role.companySlug ?? '');
  const tries = [
    () => (known ? iconOf(known, fetcher) : null),
    () => (own ? iconOf(siteOf(role.applyHost), fetcher) : null),
    () => fromHiringPage(role, fetcher),
    () => (role.company ? fromName(role.company, fetcher) : null),
  ];
  /** @type {Picture | null} */
  let best = null;
  for (const look of tries) {
    try {
      const found = await look();
      if (found && (!best || quality(found) > quality(best))) best = found;
    } catch { /* try the next place */ }
    // A name is the weakest proof, so it is asked only when nothing else answered.
    if (best && (quality(best) >= SHARP || look === tries[2])) break;
  }
  return best;
}

/** @param {import('./db.js').Tx} db @param {string} slug @param {Picture | null} found */
export async function saveLogo(db, slug, found) {
  const version = found ? createHash('sha256').update(found.body).digest('hex').slice(0, 10) : null;
  await db.query(
    `insert into logos (slug, type, body, version) values ($1, $2, $3, $4)
     on conflict (slug) do update set type = coalesce(excluded.type, logos.type), body = coalesce(excluded.body, logos.body),
       version = coalesce(excluded.version, logos.version), checked_at = now()`,
    [slug, found?.type ?? null, found?.body ?? null, version]);
  return version;
}

const address = (/** @type {string} */ slug, /** @type {string} */ version) => `/api/logo?c=${slug}&v=${version}`;

/** Logo addresses for these companies, from the tiles and from what was found before. @param {import('./db.js').Tx} db @param {string[]} slugs */
export async function knownLogos(db, slugs) {
  const { rows } = await db.query('select slug, version, checked_at < greatest(now() - (case when version is null then make_interval(hours => $3::int) else make_interval(days => $2::int) end), $4::timestamptz) as old from logos where slug = any($1::text[])', [slugs, AGAIN_DAYS, MISSING_HOURS, SHARPER_SINCE]);
  /** @type {Map<string, {url: string | null, old: boolean}>} */
  const out = new Map(rows.map((r) => [r.slug, { url: r.version ? address(r.slug, r.version) : null, old: r.old }]));
  return out;
}

/**
 * Adds `logo` to every role. A company seen for the first time is looked up at once.
 * @template {Role} T @param {T[]} jobs @param {import('./db.js').Tx | null} db @param {typeof fetch} [fetcher]
 * @param {{wait?: number, later?: (work: Promise<unknown>) => void}} [options] `later` keeps the server awake for lookups the list did not wait for.
 * @returns {Promise<(T & {logo: string | null})[]>}
 */
export async function withLogos(jobs, db, fetcher = fetch, { wait = WAIT, later = () => {} } = {}) {
  // A contest with no company named shows the site that runs it.
  const tile = (/** @type {T} */ j) => (j.companySlug ? tileFor(j.companySlug) : ANYONE_CAN_PUBLISH.test(j.applyHost) ? null : tileFor(siteOf(j.applyHost).split('.')[0]));
  const missing = new Map(jobs.filter((j) => j.companySlug && !tile(j)).map((j) => [/** @type {string} */ (j.companySlug), j]));
  /** @type {Map<string, {url: string | null, old: boolean}>} */
  let known = new Map();
  /** @type {(T & {logo: string | null})[]} */
  const out = [];
  if (db && missing.size) {
    known = await knownLogos(db, [...missing.keys()]);
    const due = [...missing].filter(([slug]) => known.get(slug)?.old ?? true);
    const find = async (/** @type {[string, T]} */ [slug, job]) => {
      try {
        const version = await saveLogo(db, slug, await findLogo(job, fetcher));
        if (!version) return;
        known.set(slug, { url: address(slug, version), old: false });
        for (const j of out) if (j.companySlug === slug) j.logo = address(slug, version);
      } catch (err) {
        console.error('logo not saved:', err instanceof Error ? err.message : 'unknown');
      }
    };
    const fresh = Promise.all(due.filter(([slug]) => !known.get(slug)?.url).slice(0, NEW_PER_READ).map(find));
    later(Promise.all([fresh, ...due.filter(([slug]) => known.get(slug)?.url).slice(0, RENEW_PER_READ).map(find)]));
    /** @type {NodeJS.Timeout | undefined} */
    let timer;
    await Promise.race([fresh, new Promise((done) => { timer = setTimeout(done, wait, null); })]);
    clearTimeout(timer);
  }
  for (const j of jobs) out.push({ ...j, logo: tile(j) ?? known.get(j.companySlug ?? '')?.url ?? null });
  return out;
}
