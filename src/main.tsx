import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import App, { firstPage } from './App.tsx'
import { startRipples } from './lib/motion'
import { matchStatusBar } from './lib/device'
import { firstFeed } from './lib/api'
import { listenForOpens, returnToPlace } from './lib/place'
import { keepUpToDate } from './lib/update'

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

if (import.meta.env.PROD && 'serviceWorker' in navigator) keepUpToDate()

void Promise.all([firstFeed(), firstPage(window.location.pathname)]).then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Page visits only: searches and links to a person or role stay out of the statistics. */}
    <Analytics beforeSend={(event) => ({ ...event, url: event.url.split(/[?#]/)[0] })} />
  </StrictMode>,
))
