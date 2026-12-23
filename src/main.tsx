import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import './index.css'
import App from './App.tsx'

// Links shared from the previous version used #opportunity= and #company=.
const old = window.location.hash.match(/^#(opportunity|company)=([\w%-]+)$/)
if (old) window.history.replaceState(null, '', `/programs?${old[1] === 'company' ? 'company' : 'open'}=${old[2]}`)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Analytics />
  </StrictMode>,
)
