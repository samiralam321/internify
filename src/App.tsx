import { Activity, Component, Suspense, lazy, memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ApplyPrompt } from './components/ApplyPrompt';
import { Footer } from './components/Footer';
import { TrackerKeeper } from './components/Keep';
import { Header } from './components/Header';
import { UpdateBar } from './components/UpdateBar';
import { Snackbar } from './components/Snackbar';
import { CACHE, DataProvider } from './lib/api';
import { applyBatchColour } from './lib/batch';
import { settleInPlace } from './lib/place';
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
type Loader = () => Promise<{ default: React.ComponentType }>;
const ready = new Map<Loader, React.ComponentType>();
const later = (title: string, load: Loader) => {
  const Waiting = lazy(load);
  // A page whose code is already here is drawn at once, without the loading strip.
  return { title, load, get Page() { return ready.get(load) ?? Waiting; } };
};
const fetchPage = (load: Loader) => load().then((m) => { ready.set(load, m.default); });

const PAGES: Record<string, { title: string; load?: Loader; Page: React.ComponentType }> = {
  '/': { title: 'Internify: live internships and jobs for your batch', Page: Home },
  '/programs': later('Yearly programs | Internify', LOAD.Programs),
  '/referrals': later('Get a referral | Internify', LOAD.Referrals),
  '/refer': later('Refer students | Internify', LOAD.Refer),
  '/tracker': later('Your tracker | Internify', LOAD.Tracker),
  '/review': later('Review referrers | Internify', LOAD.Review),
  '/app': later('Get the app | Internify', LOAD.GetApp),
  '/privacy': later('Privacy | Internify', LOAD.Privacy),
};

/** Waits a moment for the code of the page the app opens on, so it is part of the first picture. */
export const firstPage = (path: string, ms = 400) => {
  const load = Object.hasOwn(PAGES, path) ? PAGES[path].load : undefined;
  return load && Promise.race([fetchPage(load).catch(() => { /* tried again when drawn */ }), new Promise<void>((done) => { setTimeout(done, ms); })]);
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
  // Settled when it is opened, so the page is never swapped for its loaded twin while in use.
  const [Page] = useState(() => page?.Page);
  return <Guard><Suspense fallback={<div className="band opening" role="status"><span className="sr">Loading</span></div>}>{Page ? <Page /> : <NotFound />}</Suspense></Guard>;
});

export function App() {
  const { path } = useRoute();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const page = Object.hasOwn(PAGES, path) ? PAGES[path] : undefined;
  const [kept, setKept] = useState<string[]>([]);
  if (KEPT.includes(path) && !kept.includes(path)) setKept([...kept, path]);
  useEffect(() => applyBatchColour(), []);
  useLayoutEffect(() => settleInPlace(), []);
  useEffect(() => {
    // Fetch the other tabs once this one is settled, so they open at once.
    const t = setTimeout(() => { for (const load of [LOAD.Referrals, LOAD.Programs, LOAD.Tracker]) fetchPage(load).catch(() => { /* tried again when opened */ }); }, 600);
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
      <UpdateBar />
    </DataProvider>
  );
}

export default App;
