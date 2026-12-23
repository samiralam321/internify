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
const PER_READ = 6;
const AGAIN_DAYS = 7;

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

async function read(/** @type {string} */ url, /** @type {typeof fetch} */ fetcher, max = MAX_BYTES) {
  const res = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(3000) });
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

/** What the company put on its own hiring page. @returns {Promise<Picture | null>} */
async function fromHiringPage(/** @type {Role} */ role, /** @type {typeof fetch} */ fetcher) {
  const url = new URL(role.applyUrl);
  const board = /^jobs\.(lever\.co|ashbyhq\.com)$/.exec(url.hostname)?.[1];
  const org = board ? url.pathname.split('/')[1] ?? '' : /^([a-z0-9-]+)\.keka\.com$/.exec(url.hostname)?.[1] ?? '';
  const [a, b] = [compact(org), compact(role.company ?? '')];
  // An agency's page shows the agency's logo, so the names have to agree.
  if (!/^[\w-]{2,60}$/.test(org) || a.length < 3 || b.length < 3 || !(a.includes(b) || b.includes(a))) return null;
  if (!board) {
    const info = JSON.parse((await read(`https://${org}.keka.com/careers/api/organization/default/careerportalinfo`, fetcher))?.toString() ?? 'null');
    return iconOf(siteOf(hostOf(info?.companyWebsite)), fetcher);
  }
  const page = (await read(`https://jobs.${board}/${org}`, fetcher, 2_000_000))?.toString() ?? '';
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
  const known = SITES.get(role.companySlug ?? '');
  const tries = [
    () => (known ? iconOf(known, fetcher) : null),
    () => (own ? iconOf(siteOf(role.applyHost), fetcher) : null),
    () => fromHiringPage(role, fetcher),
    () => (role.company ? fromName(role.company, fetcher) : null),
  ];
  for (const look of tries) {
    try {
      const found = await look();
      if (found) return found;
    } catch { /* try the next place */ }
  }
  return null;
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
  const { rows } = await db.query('select slug, version, checked_at < now() - make_interval(days => $2) as old from logos where slug = any($1::text[])', [slugs, AGAIN_DAYS]);
  /** @type {Map<string, {url: string | null, old: boolean}>} */
  const out = new Map(rows.map((r) => [r.slug, { url: r.version ? address(r.slug, r.version) : null, old: r.old }]));
  return out;
}

/**
 * Adds `logo` to every role, looking up a few new companies each time.
 * @template {Role} T @param {T[]} jobs @param {import('./db.js').Tx | null} db @param {typeof fetch} [fetcher]
 * @returns {Promise<(T & {logo: string | null})[]>}
 */
export async function withLogos(jobs, db, fetcher = fetch) {
  // A contest with no company named shows the site that runs it.
  const tile = (/** @type {T} */ j) => (j.companySlug ? tileFor(j.companySlug) : ANYONE_CAN_PUBLISH.test(j.applyHost) ? null : tileFor(siteOf(j.applyHost).split('.')[0]));
  const missing = new Map(jobs.filter((j) => j.companySlug && !tile(j)).map((j) => [/** @type {string} */ (j.companySlug), j]));
  /** @type {Map<string, {url: string | null, old: boolean}>} */
  let known = new Map();
  if (db && missing.size) {
    known = await knownLogos(db, [...missing.keys()]);
    const look = [...missing].filter(([slug]) => known.get(slug)?.old ?? true).slice(0, PER_READ);
    await Promise.all(look.map(async ([slug, job]) => {
      const version = await saveLogo(db, slug, await findLogo(job, fetcher));
      if (version) known.set(slug, { url: address(slug, version), old: false });
    }));
  }
  return jobs.map((j) => ({ ...j, logo: tile(j) ?? known.get(j.companySlug ?? '')?.url ?? null }));
}
