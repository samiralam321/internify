import { RefreshCw } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { tick } from '../lib/device';

const FAR = 72;

/** Pull the top of the list down to check for new roles, as in any Android app. */
export function PullToRefresh({ onRefresh, busy }: { onRefresh: () => Promise<unknown>; busy: boolean }) {
  const spot = useRef<HTMLDivElement>(null);
  const latest = useRef({ onRefresh, busy });
  useEffect(() => { latest.current = { onRefresh, busy }; });

  useEffect(() => {
    let from: { x: number; y: number } | null = null;
    let far = 0;
    const show = (px: number) => {
      const el = spot.current;
      if (!el) return;
      el.style.translate = `-50% ${px}px`;
      el.style.setProperty('--turn', `${Math.min(px / FAR, 1.4) * 270}deg`);
      el.classList.toggle('ready', px >= FAR);
      el.classList.toggle('out', px > 0);
    };
    const start = (e: TouchEvent) => {
      const free = window.scrollY <= 0 && e.touches.length === 1 && !latest.current.busy && !document.querySelector('dialog[open]');
      from = free ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      far = 0;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dy = e.touches[0].clientY - from.y;
      // Sideways moves belong to the filter row.
      if (window.scrollY > 0 || dy < -4 || (far === 0 && Math.abs(e.touches[0].clientX - from.x) > Math.max(dy, 8))) { from = null; far = 0; spot.current?.classList.remove('pulling'); show(0); return; }
      if (dy < 10) return;
      const next = Math.min((dy - 10) * 0.5, 104);
      if (far < FAR && next >= FAR) tick();
      far = next;
      spot.current?.classList.add('pulling');
      show(far);
    };
    const end = () => {
      if (!from) return;
      const go = far >= FAR;
      from = null; far = 0;
      spot.current?.classList.remove('pulling');
      if (!go) { show(0); return; }
      show(FAR);
      const began = Date.now();
      // Stay long enough to be seen even when the answer is instant.
      void latest.current.onRefresh().catch(() => {}).then(() => setTimeout(() => show(0), Math.max(0, 600 - (Date.now() - began))));
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); window.removeEventListener('touchcancel', end); };
  }, []);
  return <div ref={spot} className={`pull${busy ? ' busy' : ''}`} aria-hidden="true"><RefreshCw size={20} /></div>;
}
