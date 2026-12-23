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
