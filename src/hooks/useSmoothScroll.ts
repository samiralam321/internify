import { useCallback, useEffect, useRef } from 'react';
import Lenis from 'lenis';

function getStickyHeaderHeight(): number {
  const header = document.querySelector('header');
  return header ? Math.ceil(header.getBoundingClientRect().height) : 68;
}

export function useSmoothScroll(paused: boolean) {
  const lenisRef = useRef<Lenis | null>(null);
  const rafScrollRef = useRef<number | null>(null);

  const scrollToElement = useCallback(
    (target: string | HTMLElement, extraGap = 12) => {
      if (rafScrollRef.current !== null) {
        window.cancelAnimationFrame(rafScrollRef.current);
      }

      // Wait one animation frame so React layout updates (e.g. grid -> company view)
      // have settled before measuring document height and element offsets.
      rafScrollRef.current = window.requestAnimationFrame(() => {
        rafScrollRef.current = null;
        const el =
          typeof target === 'string'
            ? (document.querySelector(target) as HTMLElement | null)
            : target;
        if (!el) return;

        const offset = getStickyHeaderHeight() + extraGap;
        const top = Math.max(
          0,
          window.scrollY + el.getBoundingClientRect().top - offset,
        );
        const lenis = lenisRef.current;

        if (lenis) {
          // Recalculate dimensions after dynamic DOM height changes and pass an
          // exact numeric coordinate so Lenis does not double-apply CSS scroll-padding-top.
          lenis.resize();
          lenis.scrollTo(top, {
            duration: 0.65,
            force: true,
          });
          return;
        }

        const prefersReduced = window.matchMedia(
          '(prefers-reduced-motion: reduce)',
        ).matches;
        window.scrollTo({
          top,
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      });
    },
    [],
  );

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (prefersReduced) {
      return;
    }

    const prevScrollBehavior = document.documentElement.style.scrollBehavior;
    // Prevent native CSS smooth-scrolling from fighting Lenis's RAF updates.
    document.documentElement.style.scrollBehavior = 'auto';

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.2,
      prevent: (node) => Boolean(node.closest('dialog[open]')),
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    const handleAnchorClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const dest = document.querySelector(href) as HTMLElement | null;
      if (!dest) return;

      e.preventDefault();
      scrollToElement(dest);
    };

    document.addEventListener('click', handleAnchorClick);

    return () => {
      document.removeEventListener('click', handleAnchorClick);
      window.cancelAnimationFrame(rafId);
      if (rafScrollRef.current !== null) {
        window.cancelAnimationFrame(rafScrollRef.current);
      }
      lenis.destroy();
      lenisRef.current = null;
      document.documentElement.style.scrollBehavior = prevScrollBehavior;
    };
  }, [scrollToElement]);

  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (paused) {
      lenis.stop();
    } else {
      lenis.start();
    }
  }, [paused]);

  return { scrollToElement };
}
