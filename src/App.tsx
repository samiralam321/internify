import { Component, Suspense, lazy, useEffect, useRef, type ReactNode } from 'react';
import { ApplyPrompt } from './components/ApplyPrompt';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { CACHE, DataProvider } from './lib/api';
import { applyBatchColour } from './lib/batch';
import { Link, useRoute } from './lib/router';
import { Home } from './pages/Home';

const PAGES: Record<string, { title: string; Page: React.ComponentType }> = {
  '/': { title: 'Internify: live internships and jobs for your batch', Page: Home },
  '/programs': { title: 'Yearly programs | Internify', Page: lazy(() => import('./pages/Programs')) },
  '/referrals': { title: 'Verified referrals | Internify', Page: lazy(() => import('./pages/Referrals')) },
  '/refer': { title: 'Refer students | Internify', Page: lazy(() => import('./pages/Refer')) },
  '/tracker': { title: 'Your tracker | Internify', Page: lazy(() => import('./pages/Tracker')) },
  '/review': { title: 'Review referrers | Internify', Page: lazy(() => import('./pages/Review')) },
  '/app': { title: 'Get the app | Internify', Page: lazy(() => import('./pages/GetApp')) },
  '/privacy': { title: 'Privacy | Internify', Page: lazy(() => import('./pages/Privacy')) },
};

function NotFound() {
  return <div className="wrap page"><div className="empty"><h1 style={{ fontSize: '2.25rem' }}>This page does not exist</h1><p>The link may be old, or mistyped.</p><Link className="btn solid" to="/">See live roles</Link></div></div>;
}

class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch() {
    // If the saved list is what broke the page, reloading must not bring it back.
    try { localStorage.removeItem(CACHE); } catch { /* storage is blocked */ }
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return <div className="wrap page"><div className="empty"><h1 style={{ fontSize: '2.25rem' }}>This page stopped working</h1><p>Reloading usually fixes it. Your tracker is safe.</p><button type="button" className="btn solid" onClick={() => window.location.reload()}>Reload</button></div></div>;
  }
}

export function App() {
  const { path } = useRoute();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
  useEffect(() => applyBatchColour(), []);
  useEffect(() => {
    document.title = page?.title ?? 'Not found | Internify';
    // Move screen readers to the new page, but not on the first load.
    if (first.current) first.current = false; else main.current?.focus({ preventScroll: true });
  }, [page]);
  return (
    <DataProvider>
      <Header />
      <main id="main" ref={main} tabIndex={-1} style={{ outline: 'none', minHeight: '70vh' }}>
        <Guard key={path}><Suspense fallback={<div className="wrap page muted">Loading…</div>}>{page ? <page.Page /> : <NotFound />}</Suspense></Guard>
      </main>
      <Footer />
      <ApplyPrompt />
    </DataProvider>
  );
}

export default App;
