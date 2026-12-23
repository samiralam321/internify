import { getFeed } from '../server/feed.js';

// Vercel's CDN keeps the answer for 2 minutes, then refreshes it in the
// background, so Source is read at most about once every 2 minutes.
export async function GET() {
  try {
    const feed = await getFeed();
    return Response.json(feed, {
      headers: { 'cache-control': 'public, max-age=0, s-maxage=120, stale-while-revalidate=86400' },
    });
  } catch (err) {
    console.error('feed failed', err);
    return Response.json(
      { error: 'The live feed could not be read just now.' },
      { status: 502, headers: { 'cache-control': 'no-store' } },
    );
  }
}
