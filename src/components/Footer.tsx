import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { SMOOTH_EASE } from '../utils/motion';

const CURRENT_YEAR = new Date().getFullYear();

const WORDMARK_CHARS = ['I', 'N', 'T', 'E', 'R', 'N', 'I', 'F', 'Y', '°'] as const;

export const Footer: React.FC = () => {
  const prefersReduced = useReducedMotion();
  const wordmarkWrapRef = useRef<HTMLDivElement>(null);
  const isWordmarkInView = useInView(wordmarkWrapRef, {
    once: true,
    amount: 0.08,
  });

  const maxDist = (WORDMARK_CHARS.length - 1) / 2;

  return (
    <footer className="relative overflow-hidden border-t border-black/10 bg-[#0b0d10] text-[#f3f4f6] dark:border-white/10 dark:bg-[#07090c]">
      {!prefersReduced && (
        <video
          aria-hidden="true"
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
        >
          <source src="/media/motionsites-background-9c9750ac.mp4" type="video/mp4" />
        </video>
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0b0d10]/55 via-[#0b0d10]/35 to-[#0b0d10]/50"
      />
      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-12 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-16 sm:pb-8">
        {/* Top Row: 3-column editorial layout */}
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:items-start">
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: SMOOTH_EASE }}
            className="md:col-span-5"
          >
            <p className="text-xs font-medium tracking-wider text-[#9ca3af] uppercase">
              Internify
            </p>
            <h2 className="mt-2.5 font-display text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              Start with one
              <span className="block text-[#d1d5db]">opportunity.</span>
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#9ca3af]">
              Helping students discover opportunities worth applying to.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <a
                href="#opportunities"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-transparent px-4 text-xs font-semibold tracking-wide text-white transition-colors hover:border-white hover:bg-white hover:text-[#0b0d10]"
              >
                <span>Explore opportunities</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>

              <a
                href="#resources"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-transparent px-4 text-xs font-semibold tracking-wide text-white transition-colors hover:border-white hover:bg-white hover:text-[#0b0d10]"
              >
                <span>More career portals</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </motion.div>

          {/* Middle Navigation Column */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-col gap-2.5 text-sm md:col-span-3"
          >
            <p className="text-xs font-semibold tracking-wider text-[#6b7280] uppercase">
              Navigate
            </p>
            <a
              href="#opportunities"
              className="font-medium text-[#d1d5db] transition-colors hover:text-white"
            >
              Explore opportunities
            </a>
            <a
              href="#categories"
              className="font-medium text-[#d1d5db] transition-colors hover:text-white"
            >
              Categories
            </a>
            <a
              href="#how-it-works"
              className="font-medium text-[#d1d5db] transition-colors hover:text-white"
            >
              How it works
            </a>
            <a
              href="#about"
              className="font-medium text-[#d1d5db] transition-colors hover:text-white"
            >
              About
            </a>
          </nav>

          {/* Right Verification & Copyright Column */}
          <div className="space-y-2 text-xs text-[#9ca3af] md:col-span-4 md:text-right">
            <p className="font-semibold tracking-wider text-[#6b7280] uppercase">
              Verification
            </p>
            <p className="leading-relaxed">
              Program details, eligibility, and deadlines may change. Always verify
              information on the official program website before applying.
            </p>
            <p className="pt-1 font-medium text-[#d1d5db]">
              © {CURRENT_YEAR} Internify
            </p>
            <p className="inline-flex items-center justify-end gap-1 text-[11px] text-[#9ca3af]">
              <span>Made with love by</span>
              <a
                href="https://samirintech.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#d1d5db] underline decoration-white/25 underline-offset-4 transition-colors hover:text-[#61cf84] hover:decoration-[#61cf84]"
              >
                Sam
              </a>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="ml-0.5 inline-block h-3.5 w-3.5 shrink-0 drop-shadow-[0_2px_4px_rgba(244,63,94,0.3)]"
              >
                <path d="M12 6.5L6.5 3L2 8L12 13V6.5Z" fill="#FDA4AF" />
                <path d="M12 6.5L17.5 3L22 8L12 13V6.5Z" fill="#FB7185" />
                <path d="M2 8L12 13V21.5L2 8Z" fill="#F43F5E" />
                <path d="M22 8L12 13V21.5L22 8Z" fill="#E11D48" />
                <path d="M12 6.5L17.5 3L12 13V6.5Z" fill="#FFE4E6" fillOpacity="0.28" />
              </svg>
            </p>
          </div>
        </div>

        {/* Giant Full-Width Edge-to-Center Staggered Letter Reveal (Detroit-style) */}
        <div
          ref={wordmarkWrapRef}
          aria-hidden="true"
          className="mt-10 flex w-full items-baseline justify-center overflow-hidden pt-2 sm:mt-14"
        >
          {WORDMARK_CHARS.map((char, idx) => {
            const distFromCenter = Math.abs(idx - maxDist);
            // Outer letters rise first (delay 0), inner letters follow smoothly
            const staggerDelay = (maxDist - distFromCenter) * 0.065;
            const isDot = char === '°';

            return (
              <span key={`${char}-${idx}`} className="inline-block overflow-y-clip px-[0.04em] -mx-[0.04em]">
                <motion.span
                  initial={
                    prefersReduced
                      ? { opacity: 0 }
                      : { opacity: 0, y: '112%' }
                  }
                  animate={
                    isWordmarkInView
                      ? { opacity: 1, y: '0%' }
                      : prefersReduced
                        ? { opacity: 0 }
                        : { opacity: 0, y: '112%' }
                  }
                  transition={{
                    duration: prefersReduced ? 0.2 : 0.78,
                    delay: prefersReduced ? 0 : staggerDelay,
                    ease: SMOOTH_EASE,
                  }}
                  className={`inline-block font-display text-[clamp(2.35rem,13vw,11rem)] font-extrabold leading-[0.88] select-none ${
                    isDot ? 'text-[#61cf84]' : 'text-white'
                  }`}
                >
                  {char}
                </motion.span>
              </span>
            );
          })}
        </div>
      </div>
    </footer>
  );
};
