import { database, hasDatabase } from '../server/db.js';

const TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/x-icon']);
const none = (/** @type {number} */ status) => new Response(null, { status, headers: { 'cache-control': 'public, max-age=60, s-maxage=600' } });

/** Hands out a logo this site already saved. It never fetches one, so it cannot be used to reach other addresses. */
export async function GET(/** @type {Request} */ req) {
  const slug = new URL(req.url).searchParams.get('c') ?? '';
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return none(400);
  if (!hasDatabase()) return none(404);
  try {
    const { rows: [logo] } = await (await database()).query('select type, body from logos where slug = $1 and body is not null', [slug]);
    if (!logo || !TYPES.has(logo.type)) return none(404);
    return new Response(new Uint8Array(logo.body), {
      headers: {
        'content-type': logo.type,
        'cache-control': 'public, max-age=604800, s-maxage=2592000',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      },
    });
  } catch (err) {
    console.error('logo failed:', err instanceof Error ? err.message : 'unknown');
    return new Response(null, { status: 503, headers: { 'cache-control': 'no-store' } });
  }
}
