import { flushSync } from 'react-dom';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isPhone = () => window.matchMedia('(max-width: 46rem)').matches;

/** Changes the page. On a phone the old one fades into the new one, while the bars stay still. */
export function changePage(change: () => void) {
  if (!document.startViewTransition || !isPhone() || calm() || document.hidden) { change(); return; }
  const root = document.documentElement;
  root.classList.add('moving');
  let done = false;
  const once = () => { if (!done) { done = true; flushSync(change); } };
  const move = document.startViewTransition(async () => {
    once();
    // A page opened for the first time needs a moment to appear.
    await new Promise((ready) => setTimeout(ready, 30));
  });
  // The fade is a bonus: if the screen is not being drawn, the page opens without it.
  setTimeout(() => { if (!done) { move.skipTransition(); once(); } }, 200);
  move.ready.catch(() => { /* skipped */ });
  move.finished.catch(() => { /* a newer change took over */ }).finally(() => root.classList.remove('moving'));
}

const PRESS = '.btn, .chip, .tabs a, .role, .onband, .picker label, .picks button, .ways a, .prog > button, .portals a';

/**
 * The ripple Android draws under a finger. It lives in its own layer above the
 * page, so nothing in the page changes, and it goes away when a scroll starts.
 */
export function startRipples() {
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !(e.target instanceof Element) || calm()) return;
    // The save button sits inside a row but answers for itself.
    const el = e.target.closest<HTMLElement>(`.save, ${PRESS}`);
    if (!el || el.matches(':disabled')) return;
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el.matches('.picker label') ? el.lastElementChild ?? el : el);
    const layer = document.createElement('div');
    layer.className = 'ripple';
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: style.borderRadius, color: style.color });
    const dot = document.createElement('i');
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const r = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
    Object.assign(dot.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
    layer.append(dot);
    (el.closest('dialog') ?? document.body).append(layer);
    dot.animate({ transform: ['scale(0.15)', 'scale(1)'] }, { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' });
    const stop = new AbortController();
    const fade = () => {
      stop.abort();
      layer.animate({ opacity: [1, 0] }, { duration: 200, delay: 90, fill: 'forwards' });
      // A timer, because an animation never ends while the screen is not being drawn.
      setTimeout(() => layer.remove(), 300);
    };
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, fade, { signal: stop.signal });
    window.addEventListener('scroll', () => { stop.abort(); layer.remove(); }, { signal: stop.signal, capture: true, passive: true });
  }, { passive: true });
}
