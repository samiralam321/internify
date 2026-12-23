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

/** @param {unknown} value @param {string} label @param {{min?: number, max: number}} size */
export function text(value, label, { min = 1, max }) {
  // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
  const s = String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  if (s.length < min) fail(400, min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`);
  if (s.length > max) fail(400, `${label} can be at most ${max} characters.`);
  return s;
}

/** @param {unknown} value @param {string} label */
export function httpsUrl(value, label) {
  const raw = text(value, label, { max: 600 });
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  let url;
  try { url = new URL(withScheme); } catch { return fail(400, `${label} must be a web address.`); }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || !url.hostname.includes('.')) {
    fail(400, `${label} must be a web address that starts with https://`);
  }
  return url.href;
}
