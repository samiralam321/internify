import { Bookmark, Briefcase, GraduationCap, Handshake } from 'lucide-react';
import { Link, useRoute } from '../lib/router';
import { isInstalled } from '../lib/device';
import { useTracker } from '../lib/tracker';
import { ThemeToggleButton } from './ThemeToggleButton';

const ITEMS = [
  { to: '/', label: 'Live roles', Icon: Briefcase },
  { to: '/programs', label: 'Programs', Icon: GraduationCap },
  { to: '/referrals', label: 'Referrals', Icon: Handshake },
  { to: '/tracker', label: 'Tracker', Icon: Bookmark },
];

export function Header() {
  const { path } = useRoute();
  const count = Object.keys(useTracker()).length;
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
              </Link>
            ))}
          </nav>
          <div className="end">
            {!isInstalled() && <Link to="/app" className="onband plain">Get the app</Link>}
            <ThemeToggleButton />
            <Link to="/refer" className="onband">I can refer</Link>
          </div>
        </div>
      </header>
      <nav className="tabs" aria-label="Main, bottom">
        {ITEMS.map(({ to, label, Icon }) => (
          <Link key={to} to={to} aria-current={current(to)}><Icon size={20} aria-hidden="true" />{label}</Link>
        ))}
      </nav>
    </>
  );
}
