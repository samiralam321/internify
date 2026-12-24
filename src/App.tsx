import { Activity, Component, Suspense, lazy, memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApplyPrompt } from './components/ApplyPrompt';
import { Footer } from './components/Footer';
import { TrackerKeeper } from './components/Keep';
import { Header } from './components/Header';
import { Snackbar } from './components/Snackbar';
import { CACHE, DataProvider } from './lib/api';
import { applyBatchColour } from './lib/batch';
import { Link, useRoute } from './lib/router';
import { Home } from './pages/Home';

const LOAD = {
  Programs: () => import('./pages/Programs'),
  Referrals: () => import('./pages/Referrals'),
  Refer: () => import('./pages/Refer'),
  Tracker: () => import('./pages/Tracker'),
  Review: () => import('./pages/Review'),
  GetApp: () => import('./pages/GetApp'),
  Privacy: () => import('./pages/Privacy'),
};
/** These two hold long lists. Once opened they stay ready in the background, so coming back is instant. */
const KEPT = ['/', '/programs'];
const PAGES: Record<string, { title: string; Page: React.ComponentType }> = {
  '/': { title: 'Internify: live internships and jobs for your batch', Page: Home },
  '/programs': { title: 'Yearly programs | Internify', Page: lazy(LOAD.Programs) },
  '/referrals': { title: 'Get a referral | Internify', Page: lazy(LOAD.Referrals) },
  '/refer': { title: 'Refer students | Internify', Page: lazy(LOAD.Refer) },
  '/tracker': { title: 'Your tracker | Internify', Page: lazy(LOAD.Tracker) },
  '/review': { title: 'Review referrers | Internify', Page: lazy(LOAD.Review) },
  '/app': { title: 'Get the app | Internify', Page: lazy(LOAD.GetApp) },
  '/privacy': { title: 'Privacy | Internify', Page: lazy(LOAD.Privacy) },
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

const Shown = memo(function Shown({ path }: { path: string }) {
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
  return <Guard><Suspense fallback={<div className="band opening" role="status"><span className="sr">Loading</span></div>}>{page ? <page.Page /> : <NotFound />}</Suspense></Guard>;
});

export function App() {
  const { path } = useRoute();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
  const [kept, setKept] = useState<string[]>([]);
  if (KEPT.includes(path) && !kept.includes(path)) setKept([...kept, path]);
  useEffect(() => applyBatchColour(), []);
  useEffect(() => {
    // Fetch the other tabs once this one is settled, so they open at once.
    const t = setTimeout(() => { for (const load of [LOAD.Referrals, LOAD.Programs, LOAD.Tracker]) load().catch(() => { /* tried again when opened */ }); }, 600);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    document.title = page?.title ?? 'Not found | Internify';
    // Move screen readers to the new page, but not on the first load.
    if (first.current) first.current = false; else main.current?.focus({ preventScroll: true });
  }, [page]);
  return (
    <DataProvider>
      <Header />
      <main id="main" ref={main} tabIndex={-1} style={{ outline: 'none', minHeight: '70vh' }}>
        {kept.map((p) => <Activity key={p} mode={p === path ? 'visible' : 'hidden'}><Shown path={p} /></Activity>)}
        {!KEPT.includes(path) && <Shown key={path} path={path} />}
      </main>
      <Footer />
      <TrackerKeeper />
      <ApplyPrompt />
      <Snackbar />
    </DataProvider>
  );
}

export default App;
