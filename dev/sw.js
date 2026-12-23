// @ts-nocheck: this file runs in the service worker, which has its own set of globals.
// The service worker: opens the app without a network and shows alerts.
// It never stores anything from /api except company logos, so no personal
// data is left on a shared computer.
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];
const APP = `app-${VERSION}`;
const PICTURES = 'pictures-1';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP);
    await cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== APP && name !== PICTURES) await caches.delete(name);
    await self.clients.claim();
  })());
});

// Some servers add a Vary header that would make the browser ignore a saved file.
const inApp = (key) => caches.match(key, { cacheName: APP, ignoreSearch: true, ignoreVary: true });

/** The newest page when the network answers in time, otherwise the saved one. */
async function page(request) {
  const saved = async () => (await inApp('/')) ?? Response.error();
  try {
    const slow = new Promise((resolve) => { setTimeout(resolve, 3500); });
    const fresh = await Promise.race([fetch(request), slow]);
    return fresh ?? (await inApp('/')) ?? fetch(request);
  } catch {
    return saved();
  }
}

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
    if (!url.pathname.startsWith('/api/')) event.respondWith(page(request));
  } else if (url.pathname === '/manifest.webmanifest') {
    // Android reads the app's name, icon and bar colour from here, so a saved copy is only for when there is no network.
    event.respondWith(fetch(request, { cache: 'no-cache' }).catch(async () => (await inApp(url.pathname)) ?? Response.error()));
  } else if (url.pathname.startsWith('/logos/') || url.pathname === '/api/logo') {
    event.respondWith(picture(request));
  } else if (url.pathname.startsWith('/assets/') || FILES.includes(url.pathname)) {
    event.respondWith(inApp(url.pathname).then((hit) => hit ?? fetch(request)));
  }
});

self.addEventListener('push', (event) => {
  let news = {};
  try { news = event.data?.json() ?? {}; } catch { /* show the general message */ }
  event.waitUntil(Promise.all([
    self.registration.showNotification(String(news.title || 'New roles on Internify'), {
      body: String(news.body || 'Open the app to see them.'),
      icon: '/icons/icon-192.png',
      badge: '/icons/badge.png',
      // A reminder must not replace the news about roles, or the other way round.
      tag: ['tracker', 'test'].includes(news.tag) ? news.tag : 'roles',
      vibrate: [120, 60, 120],
      renotify: true,
      data: { url: typeof news.url === 'string' && /^\/(?!\/)/.test(news.url) ? news.url : '/' },
    }),
    self.navigator.setAppBadge?.().catch(() => {}),
  ]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { href } = new URL(event.notification.data?.url ?? '/', self.location.origin);
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open) return self.clients.openWindow(href);
    await open.focus();
    return open.navigate(href).catch(() => self.clients.openWindow(href));
  })());
});
