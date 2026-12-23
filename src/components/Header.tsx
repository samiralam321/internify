import { Bookmark, Briefcase, Download, GraduationCap, Handshake } from 'lucide-react';
import { isDue, useAsks } from '../lib/asks';
import { useNow } from '../lib/format';
import { Link, openTab, useRoute } from '../lib/router';
import { isInstalled, tick, useMedia } from '../lib/device';
import { isUrgent, useTracker } from '../lib/tracker';
import { AlertIcon } from './AlertButton';
import { ThemeToggleButton } from './ThemeToggleButton';

const ITEMS = [
  { to: '/', label: 'Live roles', Icon: Briefcase },
  { to: '/programs', label: 'Programs', Icon: GraduationCap },
  { to: '/referrals', label: 'Referrals', Icon: Handshake },
  { to: '/tracker', label: 'Tracker', Icon: Bookmark },
];

export function Header() {
  const { path } = useRoute();
  const tracked = Object.values(useTracker()).filter((t) => !t.ended);
  const count = tracked.length;
  const now = useNow(600_000);
  const urgent = tracked.filter((t) => isUrgent(t, now)).length;
  const phone = useMedia('(max-width: 46rem)');
  const due = useAsks().filter((a) => isDue(a, now)).length;
  const current = (to: string) => (path === to ? ('page' as const) : undefined);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="band top">
        <div className="wrap">
          <Link to="/" className="wordmark">Internify°</Link>
          <nav className="nav" aria-label="Main">
            {ITEMS.map(({ to, label }) => (
              <Link key={to} to={to} aria-current={current(to)}>
                {label}{to === '/tracker' && count > 0 && <span className="n">{count}</span>}
                {to === '/referrals' && due > 0 && <span className="due">{due}<span className="sr"> to follow up</span></span>}
              </Link>
            ))}
          </nav>
          <div className="end">
            {!isInstalled() && (phone ? <Link to="/app" className="onband square" aria-label="Get the app"><Download size={18} aria-hidden="true" /></Link> : <Link to="/app" className="onband">Get the app</Link>)}
            {phone && <AlertIcon />}
            <ThemeToggleButton />
          </div>
        </div>
      </header>
      <nav className="tabs" aria-label="Main, bottom">
        {ITEMS.map(({ to, label, Icon }) => (
          <Link key={to} to={to} aria-current={current(to)} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); tick(); openTab(to); }}><Icon size={20} aria-hidden="true" />{label}{to === '/referrals' && due > 0 && <span className="due">{due}<span className="sr"> to follow up</span></span>}{to === '/tracker' && urgent > 0 && <span className="due">{urgent}<span className="sr"> soon</span></span>}</Link>
        ))}
      </nav>
    </>
  );
}
