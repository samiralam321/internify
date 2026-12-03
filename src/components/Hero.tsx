import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Briefcase,
  Compass,
  Search,
  X,
} from 'lucide-react';
import {
  ScrollPerspectiveStage,
  SpotlightSurface,
} from './ScrollMotion';
import { SMOOTH_EASE } from '../utils/motion';
import { FlyingPaperPlane } from './FlyingPaperPlane';

interface HeroProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onExploreSubmit: () => void;
  onSelectCompanyFromHero: (slug: string) => void;
  onJumpToDirect: () => void;
  totalCount: number;
  directCount: number;
  companyCount: number;
}

const ORBITAL_HIGHLIGHTS = [
  {
    slug: 'google',
    company: 'Google',
    logoPath: '/logos/google-g.svg',
    tag: 'Open-Source & SWE',
    subtitle: 'GSoC · STEP · Internships',
    badgeClasses:
      'bg-[#EEF4FF] text-[#1D4ED8] dark:border dark:border-blue-400/20 dark:bg-blue-500/15 dark:text-blue-300',
    tiltClass: 'lg:-rotate-6 lg:translate-y-4',
  },
  {
    slug: 'amazon',
    company: 'Amazon',
    logoPath: '/logos/amazon.svg',
    tag: 'Direct & Challenge',
    subtitle: 'HackOn · SDE Interns',
    badgeClasses:
      'bg-[#FFF7ED] text-[#B45309] dark:border dark:border-amber-400/20 dark:bg-amber-500/15 dark:text-amber-300',
    tiltClass: 'lg:-rotate-2 lg:-translate-y-2',
  },
  {
    slug: 'microsoft',
    company: 'Microsoft',
    logoPath: '/logos/microsoft.svg',
    tag: 'Explore & SWE',
    subtitle: 'Internships · Imagine Cup',
    badgeClasses:
      'bg-[#EFF6FF] text-[#0369A1] dark:border dark:border-sky-400/20 dark:bg-sky-500/15 dark:text-sky-300',
    tiltClass: 'lg:rotate-0 lg:-translate-y-4',
  },
  {
    slug: 'flipkart',
    company: 'Flipkart',
    logoPath: '/logos/flipkart.svg',
    tag: 'Campus Challenges',
    subtitle: 'GRiD · Girls Wanna Code',
    badgeClasses:
      'bg-[#EEF2FF] text-[#3730A3] dark:border dark:border-indigo-400/20 dark:bg-indigo-500/15 dark:text-indigo-300',
    tiltClass: 'lg:rotate-2 lg:-translate-y-2',
  },
  {
    slug: 'uber',
    company: 'Uber',
    logoPath: '/logos/uber-modern.svg',
    tag: 'Early Career',
    subtitle: 'She++ · UberSTAR · SWE',
    badgeClasses:
      'bg-[#F3F4F6] text-[#111827] dark:border dark:border-white/15 dark:bg-white/10 dark:text-slate-200',
    tiltClass: 'lg:rotate-6 lg:translate-y-4',
  },
];

const MINI_LOGO_STACK = [
  { name: 'Amazon', logo: '/logos/amazon.svg' },
  { name: 'Google', logo: '/logos/google-g.svg' },
  { name: 'Microsoft', logo: '/logos/microsoft.svg' },
  { name: 'GitHub', logo: '/logos/github.svg' },
  { name: 'Adobe', logo: '/logos/adobe.svg' },
  { name: 'Salesforce', logo: '/logos/salesforce.svg' },
];

export const Hero: React.FC<HeroProps> = ({
  searchQuery,
  onSearchChange,
  onExploreSubmit,
  onSelectCompanyFromHero,
  onJumpToDirect,
  totalCount,
  directCount,
  companyCount,
}) => {
  const prefersReduced = useReducedMotion();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExploreSubmit();
  };

  const enterProps = (delay: number) =>
    prefersReduced
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2, delay } }
      : {
          initial: { opacity: 0, y: 16 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.65, delay, ease: SMOOTH_EASE },
        };

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-black/[0.06] bg-[#f1f4f8] pt-11 pb-10 sm:pt-14 sm:pb-14 dark:border-white/[0.08] dark:bg-[#0b0e14]"
    >
      {/* Lossless 4K Blue Gradient Background (shifted slightly right on mobile so sky glow shows, paired with bottom-left glow below) */}
      <img
        src="/media/bg-blue-gradient-4k.webp"
        alt=""
        aria-hidden="true"
        decoding="sync"
        fetchPriority="high"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[84%_10%] select-none sm:object-center dark:opacity-60 dark:brightness-[0.52] dark:saturate-[1.35]"
      />
      {/* Mobile/Tablet portrait sky-blue corner glows matching the 4K gradient aesthetic */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(78%_40%_at_92%_6%,rgba(24,140,255,0.34)_0%,rgba(96,165,250,0.14)_52%,rgba(255,255,255,0)_100%),radial-gradient(84%_42%_at_6%_94%,rgba(24,140,255,0.38)_0%,rgba(96,165,250,0.16)_52%,rgba(255,255,255,0)_100%)] lg:hidden dark:hidden"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.22)_0%,rgba(11,14,20,0.58)_55%,rgba(11,14,20,0.92)_100%)] dark:block dark:max-lg:bg-[radial-gradient(80%_42%_at_92%_6%,rgba(37,99,235,0.32)_0%,transparent_72%),radial-gradient(84%_44%_at_8%_94%,rgba(37,99,235,0.36)_0%,transparent_72%),linear-gradient(180deg,rgba(11,14,20,0.55)_0%,rgba(11,14,20,0.85)_100%)]"
      />

      <FlyingPaperPlane />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">

        {/* Left Tilted Feature Card positioned beside Headline/Search (zero overlap) */}
        <div className="hidden lg:block">
          <button
            type="button"
            onClick={onJumpToDirect}
            className="absolute top-12 left-4 z-20 w-48 -rotate-4 rounded-2xl border border-black/[0.07] bg-white/95 p-4 text-left shadow-[0_12px_30px_rgba(17,19,21,0.06)] backdrop-blur-sm transition-transform hover:-translate-y-1 xl:left-0 xl:w-52 dark:border-white/[0.1] dark:bg-[#161a22]/95 dark:shadow-[0_12px_30px_rgba(0,0,0,0.4)]"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#ecfdf3] text-[#167c42] dark:bg-emerald-950/70 dark:text-[#61cf84]">
              <Briefcase className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="mt-3 font-display text-sm font-bold leading-snug text-[#111315] dark:text-[#f3f4f6]">
              Apply directly on official portals.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
              {directCount} company student career hubs verified.
            </p>
          </button>
        </div>

        {/* Right Tilted Feature Card positioned cleanly below Paper Plane (zero overlap) */}
        <div className="hidden lg:block">
          <button
            type="button"
            onClick={onExploreSubmit}
            className="absolute top-36 right-4 z-20 w-48 rotate-4 rounded-2xl border border-black/[0.07] bg-white/95 p-4 text-left shadow-[0_12px_30px_rgba(17,19,21,0.06)] backdrop-blur-sm transition-transform hover:-translate-y-1 xl:right-0 xl:w-52 dark:border-white/[0.1] dark:bg-[#161a22]/95 dark:shadow-[0_12px_30px_rgba(0,0,0,0.4)]"
          >
            <div className="flex items-center -space-x-1.5" aria-hidden="true">
              {MINI_LOGO_STACK.map((item) => (
                <span
                  key={item.name}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-white p-1"
                >
                  <img
                    src={item.logo}
                    alt=""
                    className="max-h-full max-w-full object-contain"
                  />
                </span>
              ))}
            </div>
            <p className="mt-3 font-display text-sm font-bold leading-snug text-[#111315] dark:text-[#f3f4f6]">
              Pathways clearly labeled.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
              {totalCount} programs across {companyCount} organizations.
            </p>
          </button>
        </div>

        {/* Center Hero Copy & Search */}
        <div className="relative z-10 mx-auto max-w-xl text-center">
          <motion.h1
            {...enterProps(0)}
            className="font-display text-4xl font-bold tracking-[-0.03em] text-[#111315] sm:text-6xl sm:leading-[1.06] dark:text-[#f9fafb]"
          >
            Find your next
            <span className="block text-[#1f2937] dark:text-[#d1d5db]">
              internship opportunity.
            </span>
          </motion.h1>

          <motion.p
            {...enterProps(0.08)}
            className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#5a6577] sm:text-base dark:text-[#a1a9b8]"
          >
            Hackathons, hiring challenges, and student programs that can help you land an
            internship, build real-world skills, and get noticed by recruiters.
          </motion.p>

          {/* Search Pill + Dual Action Buttons */}
          <motion.form
            {...enterProps(0.16)}
            onSubmit={handleSubmit}
            role="search"
            aria-label="Search opportunities"
            className="mx-auto mt-6 max-w-xl"
          >
            <div className="flex flex-col gap-2 rounded-2xl border border-black/[0.09] bg-white p-1.5 shadow-[0_6px_20px_rgba(17,19,21,0.05)] sm:flex-row sm:items-center sm:rounded-full dark:border-white/15 dark:bg-[#161a22] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
              <div className="relative flex flex-1 items-center">
                <Search
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <label htmlFor="hero-search-input" className="sr-only">
                  Search companies, programs, or skills
                </label>
                <input
                  id="hero-search-input"
                  type="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search companies, programs, or skills..."
                  className="h-11 w-full rounded-xl bg-transparent pr-9 pl-10 text-base text-[#111315] placeholder:text-slate-400 focus:outline-none sm:rounded-full sm:text-sm dark:text-[#f3f4f6] dark:placeholder:text-[#6b7280]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Clear search query"
                    className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="btn-shine group relative inline-flex h-11 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#111315] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#272b30] active:scale-[0.96] sm:rounded-full dark:bg-[#f3f4f6] dark:text-[#0b0d10] dark:hover:bg-white"
              >
                <span
                  aria-hidden="true"
                  className="btn-shine-bar pointer-events-none absolute inset-y-0 left-0 w-1/2"
                />
                <span className="relative z-10">Explore opportunities</span>
                <ArrowRight
                  className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </motion.form>

          <motion.div
            {...enterProps(0.22)}
            className="mt-4 flex flex-wrap items-center justify-center gap-3"
          >
            <button
              type="button"
              onClick={onJumpToDirect}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 text-xs font-semibold text-[#111315] shadow-2xs transition-colors hover:bg-[#f0f0ec] dark:border-white/15 dark:bg-[#161a22] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
            >
              <Briefcase className="h-3.5 w-3.5 text-[#167c42] dark:text-[#61cf84]" aria-hidden="true" />
              <span>Browse {directCount} direct internship portals</span>
            </button>
            <span className="text-xs font-medium text-[#334155] dark:text-[#9ca3af]">
              One place to discover opportunities worth applying to.
            </span>
          </motion.div>
        </div>

        {/* Curved Orbital Company Showcase with Scroll Perspective */}
        <div className="relative mt-10 lg:mt-14">
          {/* Center Curved Orbital Preview Cards — Real Clickable Companies */}
          <ScrollPerspectiveStage className="relative z-10 mx-auto max-w-4xl">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-3.5">
              {ORBITAL_HIGHLIGHTS.map((item, index) => (
                <SpotlightSurface
                  key={item.slug}
                  className={`rounded-2xl border border-black/[0.08] bg-white/95 shadow-[0_10px_28px_rgba(17,19,21,0.06)] backdrop-blur-sm transition-transform duration-200 hover:-translate-y-1 hover:border-[#111315]/30 hover:shadow-[0_14px_32px_rgba(17,19,21,0.1)] dark:border-white/[0.1] dark:bg-[#161a22]/95 dark:shadow-[0_12px_30px_rgba(0,0,0,0.45)] dark:hover:border-white/25 ${
                    index === 4 ? 'col-span-2 sm:col-span-1' : ''
                  } ${item.tiltClass}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCompanyFromHero(item.slug)}
                    className="group flex h-full w-full flex-col justify-between p-3 text-left active:scale-[0.98] sm:p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex max-w-full items-center gap-1 truncate rounded-md px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${item.badgeClasses}`}
                      >
                        <Compass className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.tag}</span>
                      </span>
                    </div>

                    <div className="my-3 inline-flex h-10 w-fit min-w-10 items-center justify-center rounded-lg px-1.5 dark:bg-[#f1f5f9]/95 dark:px-2.5 dark:ring-1 dark:ring-white/15">
                      <img
                        src={item.logoPath}
                        alt={`${item.company} logo`}
                        className="h-6 w-auto max-w-[96px] object-contain"
                      />
                    </div>

                    <div>
                      <p className="font-display text-xs font-bold text-[#111315] dark:text-[#f3f4f6]">
                        {item.company}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#5a6577] dark:text-[#a1a9b8]">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                </SpotlightSurface>
              ))}
            </div>
          </ScrollPerspectiveStage>
        </div>

        {/* Bottom Anchor matching Mindly° */}
        <div className="mt-8 flex items-center justify-center border-t border-black/[0.08] pt-5 sm:mt-10 sm:justify-start dark:border-white/[0.08]">
          <div className="inline-flex items-center gap-3 rounded-full border border-black/[0.07] bg-white/85 px-3.5 py-1.5 backdrop-blur-md dark:border-white/10 dark:bg-[#161a22]/85">
            <div className="flex items-center -space-x-2" aria-hidden="true">
              {MINI_LOGO_STACK.slice(0, 4).map((item) => (
                <span
                  key={item.name}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-white p-1 shadow-2xs"
                >
                  <img
                    src={item.logo}
                    alt=""
                    className="max-h-full max-w-full object-contain"
                  />
                </span>
              ))}
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-black/10 bg-[#111315] text-[11px] font-bold text-white dark:border-white/15 dark:bg-[#61cf84] dark:text-[#0b0d10]">
                +{companyCount - 4}
              </span>
            </div>
            <p className="text-xs font-medium text-[#374151] dark:text-[#a1a9b8]">
              <span className="font-semibold text-[#111315] dark:text-[#f3f4f6]">
                {companyCount} companies
              </span>{' '}
              &amp; portals ·{' '}
              <span className="font-semibold text-[#111315] dark:text-[#f3f4f6]">
                {totalCount}
              </span>{' '}
              verified listings
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
