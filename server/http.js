/** An error whose message is safe and useful to show to the person. */
export class UserError extends Error {
  constructor(/** @type {number} */ status, /** @type {string} */ message) {
    super(message);
    this.status = status;
  }
}

/** @returns {never} */
export function fail(/** @type {number} */ status, /** @type {string} */ message) {
  throw new UserError(status, message);
}

/**
 * Plain text from a person. Control characters go, and so do the invisible and
 * direction-changing ones that can make a name or link read as something else.
 * @param {unknown} value @param {string} label @param {{min?: number, max: number, lines?: boolean}} size
 */
export function text(value, label, { min = 1, max, lines = false }) {
  if (value !== undefined && value !== null && typeof value !== 'string' && typeof value !== 'number') fail(400, `${label} must be text.`);
  // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
  let s = String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, '');
  s = (lines ? s.replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ')).trim();
  if (s.length < min) fail(400, min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`);
  if (s.length > max) fail(400, `${label} can be at most ${max} characters.`);
  return s;
}

const NOT_PUBLIC = /^\[|^[\d.]+$|(^|\.)(localhost|local|internal|intranet|lan|home|test|invalid|onion)$/;

/** @param {unknown} value @param {string} label @param {{allowHttp?: boolean}} [opts] Job posts sometimes only have an http link. */
export function httpsUrl(value, label, { allowHttp = false } = {}) {
  const raw = text(value, label, { max: 600 });
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let url;
  try { url = new URL(withScheme); } catch { return fail(400, `${label} must be a web address.`); }
  if (!(url.protocol === 'https:' || (allowHttp && url.protocol === 'http:')) || url.username || url.password || !url.hostname.includes('.') || NOT_PUBLIC.test(url.hostname)) {
    fail(400, `${label} must be a web address that starts with https://`);
  }
  return url.href;
}

export function reply(/** @type {unknown} */ body, /** @type {number} */ status = 200, /** @type {string[]} */ cookies = []) {
  const res = Response.json(body, { status, headers: { 'cache-control': 'private, no-store', vary: 'cookie' } });
  for (const c of cookies) res.headers.append('set-cookie', c);
  return res;
}

export async function guarded(/** @type {() => Promise<Response>} */ run) {
  try {
    return await run();
  } catch (err) {
    if (err instanceof UserError) return reply({ error: err.message }, err.status);
    // The message only: a database error object can carry a person's details.
    console.error('app request failed:', err instanceof Error ? err.message : 'unknown');
    return reply({ error: 'Something went wrong on our side. Try again in a minute.' }, 500);
  }
}

/** Refuses anything that is not a small JSON post from this site's own pages. */
export function checkPost(/** @type {Request} */ req) {
  // Browsers always send Origin on posts, so this blocks forged forms.
  const origin = req.headers.get('origin');
  const host = req.headers.get('host') ?? new URL(req.url).host;
  const site = req.headers.get('sec-fetch-site');
  if ((origin && (!URL.canParse(origin) || new URL(origin).host !== host)) || (site && site !== 'same-origin')) fail(403, 'This request came from another site.');
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) fail(415, 'Send JSON.');
}

/** @param {Request} req @param {number} [max] @returns {Promise<any>} */
export async function readBody(req, max = 20_000) {
  if (Number(req.headers.get('content-length') ?? 0) > max) fail(413, 'That is too much text.');
  const raw = await req.text();
  if (raw.length > max) fail(413, 'That is too much text.');
  let body;
  try { body = JSON.parse(raw || '{}'); } catch { return fail(400, 'Send JSON.'); }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) fail(400, 'Send JSON.');
  return body;
}

/** Vercel sets x-real-ip itself, so a visitor cannot choose it. */
export const ipOf = (/** @type {Request} */ req) => req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
