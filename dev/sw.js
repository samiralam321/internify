// @ts-nocheck: this file runs in the service worker, which has its own set of globals.
// The service worker: opens the app without a network and shows alerts.
// It never stores anything from /api except company logos. The one personal thing
// it reads is the list of skills the page left for it, which goes when the resume goes.
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];
const APP = `app-${VERSION}`;
const PICTURES = 'pictures-1';
/** Written by src/lib/match.ts. */
const ME = 'me-1';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP);
    await cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (![APP, PICTURES, ME].includes(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

// Some servers add a Vary header that would make the browser ignore a saved file.
const inApp = (key) => caches.match(key, { cacheName: APP, ignoreSearch: true, ignoreVary: true });

/**
 * The saved page opens at once, however slow the network is. The browser looks
 * for a newer sw.js at every visit, and main.tsx then shows the new version.
 */
const page = async (request) => (await inApp('/')) ?? fetch(request);

async function picture(request) {
  const cache = await caches.open(PICTURES);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    const all = await cache.keys();
    if (all.length > 300) await Promise.all(all.slice(0, 50).map((k) => cache.delete(k)));
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (!url.pathname.startsWith('/api/') && !/\.\w+$/.test(url.pathname)) event.respondWith(page(request));
  } else if (url.pathname === '/manifest.webmanifest') {
    // Android reads the app's name, icon and bar colour from here, so a saved copy is only for when there is no network.
    event.respondWith(fetch(request, { cache: 'no-cache' }).catch(async () => (await inApp(url.pathname)) ?? Response.error()));
  } else if (url.pathname.startsWith('/logos/') || url.pathname === '/api/logo') {
    event.respondWith(picture(request));
  } else if (url.pathname.startsWith('/assets/') || FILES.includes(url.pathname)) {
    event.respondWith(inApp(url.pathname).then((hit) => hit ?? fetch(request)));
  }
});

/* __RATE__ */

/** Says how well new roles fit the resume on this device. Nothing about it is sent anywhere. */
async function withFit(news) {
  try {
    const me = await (await caches.match('/me', { cacheName: ME }))?.json();
    if (!me || !Array.isArray(news.roles) || !news.roles.length) return news;
    const good = news.roles.map((r) => ({ r, fit: rate(r.job, me, r.open) })).filter(({ fit }) => isGood(fit))
      .sort((a, b) => (b.fit.verdict === 'strong') - (a.fit.verdict === 'strong') || b.fit.score - a.fit.score);
    if (!good.length) return news;
    const [{ r, fit }] = good;
    const how = `${fit.verdict === 'strong' ? 'Strong' : 'Possible'} fit for you: ${fit.have} of ${fit.of} skills`;
    // One role: its name is the title already.
    if (/^\/\?role=/.test(news.url ?? '')) return { ...news, body: [how, r.pay].filter(Boolean).join(' · ') };
    const name = r.company ? `${r.title} at ${r.company}` : r.title;
    const rest = good.length - 1;
    return { ...news, title: `${news.title}, ${good.length} may suit you`, body: `${name}. ${how}${rest ? `, and ${rest} more` : ''}.` };
  } catch { return news; }
}

self.addEventListener('push', (event) => {
  let news = {};
  try { news = event.data?.json() ?? {}; } catch { /* show the general message */ }
  event.waitUntil(Promise.all([
    withFit(news).then((news) => self.registration.showNotification(String(news.title || 'New roles on Internify'), {
      body: String(news.body || 'Open the app to see them.'),
      icon: '/icons/icon-192.png',
      badge: '/icons/badge.png',
      // A reminder must not replace the news about roles, or the other way round.
      tag: ['tracker', 'test'].includes(news.tag) ? news.tag : 'roles',
      vibrate: [120, 60, 120],
      renotify: true,
      data: { url: typeof news.url === 'string' && /^\/(?!\/)/.test(news.url) ? news.url : '/' },
    })),
    self.navigator.setAppBadge?.().catch(() => {}),
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url ?? '/', self.location.origin);
  // Tells the app to show the newest roles, not the place it was left at.
  if (target.pathname === '/' && !target.search) target.hash = 'new';
  const { href } = target;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow(href);
    await open.focus();
    // The app shows it without loading again. An older or sleeping one does not answer, so that one is loaded.
    const heard = await new Promise((done) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => done(true);
      open.postMessage({ open: href }, [port2]);
      setTimeout(() => done(false), 1500);
    });
    if (heard) return;
    return open.navigate(href).catch(() => self.clients.openWindow(href));
  })());
});
