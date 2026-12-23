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

/** How long a finger must rest before it counts as a press, and how far it may move. Both are what Android uses. */
const PRESS_MS = 100;
const SLOP = 8;

function drawRipple(el: HTMLElement, x: number, y: number) {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el.matches('.picker label') ? el.lastElementChild ?? el : el);
  const layer = document.createElement('div');
  layer.className = 'ripple';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: style.borderRadius, color: style.color });
  const dot = document.createElement('i');
  const left = x - box.left;
  const top = y - box.top;
  const r = Math.hypot(Math.max(left, box.width - left), Math.max(top, box.height - top));
  Object.assign(dot.style, { left: `${left - r}px`, top: `${top - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
  layer.append(dot);
  (el.closest('dialog') ?? document.body).append(layer);
  dot.animate({ transform: ['scale(0.15)', 'scale(1)'] }, { duration: 260, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' });
  return layer;
}

/**
 * The ripple Android draws when something is pressed. It lives in its own layer
 * above the page, so nothing in the page changes. A finger that scrolls never
 * draws one, and one already drawn goes at once, because the layer would stay
 * behind while the page moves.
 */
export function startRipples() {
  let scrolledAt = -Infinity;
  window.addEventListener('scroll', () => { scrolledAt = performance.now(); }, { capture: true, passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !e.isPrimary || !(e.target instanceof Element) || calm()) return;
    // This touch only stops a page that is still gliding.
    if (performance.now() - scrolledAt < 120) return;
    // The save button sits inside a row but answers for itself.
    const el = e.target.closest<HTMLElement>(`.save, ${PRESS}`);
    if (!el || el.matches(':disabled')) return;
    const { clientX: x, clientY: y } = e;
    let layer: HTMLElement | null = null;
    const draw = () => { layer ??= drawRipple(el, x, y); };
    const wait = setTimeout(draw, PRESS_MS);
    const over = new AbortController();
    const { signal } = over;
    const drop = () => { clearTimeout(wait); over.abort(); layer?.remove(); };
    const press = () => {
      clearTimeout(wait);
      over.abort();
      draw(); // a quick tap ends before the wait does
      const shown = layer;
      shown?.animate({ opacity: [1, 0] }, { duration: 200, delay: 90, fill: 'forwards' });
      // A timer, because an animation never ends while the screen is not being drawn.
      setTimeout(() => shown?.remove(), 300);
      window.addEventListener('scroll', () => shown?.remove(), { once: true, capture: true, passive: true });
    };
    window.addEventListener('pointerup', press, { signal });
    window.addEventListener('pointercancel', drop, { signal });
    window.addEventListener('pointermove', (m) => { if (Math.hypot(m.clientX - x, m.clientY - y) > SLOP) drop(); }, { signal, passive: true });
    window.addEventListener('scroll', drop, { signal, capture: true, passive: true });
  }, { passive: true });
}
