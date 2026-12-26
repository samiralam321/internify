import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import App, { firstPage } from './App.tsx'
import { startRipples } from './lib/motion'
import { matchStatusBar } from './lib/device'
import { firstFeed } from './lib/api'
import { listenForOpens, resumed, returnToPlace } from './lib/place'

// Links shared from the previous version used #opportunity= and #company=.
const old = window.location.hash.match(/^#(opportunity|company)=([\w%-]+)$/)
if (old) window.history.replaceState(null, '', `/programs?${old[1] === 'company' ? 'company' : 'open'}=${old[2]}`)

// After an update, a tab left open asks for page files that no longer exist.
// Reload once to pick up the new version instead of showing an error.
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('internify:reloaded') ?? 0) < 60_000) return
    sessionStorage.setItem('internify:reloaded', String(Date.now()))
  } catch { return }
  event.preventDefault()
  window.location.reload()
})

returnToPlace()
matchStatusBar()
startRipples()
listenForOpens()
;(navigator as { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {})

// Offline use and alerts. An app can stay open for days, so it asks for updates itself.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // The saved copy opens at once. When a newer version arrives in the first seconds,
  // before anything was touched, show that one; otherwise it waits for the next visit.
  // Someone returning to where they left off is never interrupted.
  if (navigator.serviceWorker.controller && !resumed()) {
    let touched = false
    for (const type of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(type, () => { touched = true }, { once: true, capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { touched = true }, { once: true })
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!touched && performance.now() < 20_000) window.location.reload() }, { once: true })
  }
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').then((reg) => {
    let asked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || Date.now() - asked < 3_600_000) return
      asked = Date.now()
      void reg.update().catch(() => {})
    })
  }, () => { /* private windows may refuse it; the site works without */ }))
}

void Promise.all([firstFeed(), firstPage(window.location.pathname)]).then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Page visits only: searches and links to a person or role stay out of the statistics. */}
    <Analytics beforeSend={(event) => ({ ...event, url: event.url.split(/[?#]/)[0] })} />
  </StrictMode>,
))
