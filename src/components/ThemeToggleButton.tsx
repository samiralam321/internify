import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { flushSync } from 'react-dom';

/** Changes between light and dark. Where the browser can, the new look spreads out from the button. */
export function ThemeToggleButton() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const change = (button: HTMLElement) => {
    const root = document.documentElement;
    const apply = () => {
      root.classList.toggle('dark', !dark);
      try { localStorage.setItem('theme', dark ? 'light' : 'dark'); } catch { /* kept until the page closes */ }
      flushSync(() => setDark(!dark));
    };
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { apply(); return; }
    const box = button.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const far = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.classList.add('recolouring');
    const turn = document.startViewTransition(apply);
    turn.ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    ), () => { /* skipped, the change itself is done */ });
    void turn.finished.finally(() => root.classList.remove('recolouring'));
  };
  return (
    <button type="button" className="onband square" onClick={(e) => change(e.currentTarget)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
