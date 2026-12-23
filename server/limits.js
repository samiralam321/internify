// Counts how often something happened in a time window, shared by every server.
import { fail } from './http.js';

/**
 * @param {import('./db.js').Tx} db @param {string} key @param {number} max @param {number} seconds
 * @param {string} [message]
 */
export async function limit(db, key, max, seconds, message = 'Too many tries. Wait a few minutes and try again.') {
  const { rows: [row] } = await db.query(
    `insert into rate_limits (key, window_start, n) values ($1, to_timestamp(floor(extract(epoch from now()) / $2::int) * $2::int), 1)
     on conflict (key, window_start) do update set n = rate_limits.n + 1 returning n`,
    [key, seconds],
  );
  if (row.n > max) fail(429, message);
}
