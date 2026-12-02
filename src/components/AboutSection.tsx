import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { PathwayIndicator } from '../types/opportunity';
import {
  AmbientLightingArc,
  ScrollPerspectiveStage,
  ScrollRevealBlock,
  SpotlightSurface,
} from './ScrollMotion';
import { PathwayBadge } from './StatusBadges';

interface AboutSectionProps {
  onSelectCompany: (slug: string) => void;
}

const PATHWAY_EXAMPLES: {
  pathway: PathwayIndicator;
  summary: string;
  companyName: string;
  companySlug: string;
  programName: string;
  logoPath: string;
}[] = [
  {
    pathway: 'Direct internship',
    summary: 'Official program directly hires interns.',
    companyName: 'Amazon',
    companySlug: 'amazon',
    programName: 'Amazon SDE Internships',
    logoPath: '/logos/amazon.svg',
  },
  {
    pathway: 'Internship pathway',
    summary: 'Top performance can lead to an internship offer.',
    companyName: 'Flipkart',
    companySlug: 'flipkart',
    programName: 'Flipkart GRiD',
    logoPath: '/logos/flipkart.svg',
  },
  {
    pathway: 'Interview opportunity',
    summary: 'Selected finalists may earn direct interviews.',
    companyName: 'Infosys',
    companySlug: 'infosys',
    programName: 'Infosys HackWithInfy',
    logoPath: '/logos/infosys.svg',
  },
  {
    pathway: 'Experience only',
    summary: 'Mentorship & skills without direct company hiring.',
    companyName: 'Google',
    companySlug: 'google',
    programName: 'Google Summer of Code',
    logoPath: '/logos/google-g.svg',
  },
  {
    pathway: 'Not confirmed',
    summary: 'Official pages do not confirm hiring outcomes yet.',
    companyName: 'Flipkart',
    companySlug: 'flipkart',
    programName: 'Flipkart Runway',
    logoPath: '/logos/flipkart.svg',
  },
];

export const AboutSection: React.FC<AboutSectionProps> = ({
  onSelectCompany,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = PATHWAY_EXAMPLES[selectedIndex];

  return (
    <section
      id="about"
      className="relative overflow-hidden border-t border-black/[0.06] bg-[#f8fafc]/70 py-12 sm:py-16 dark:border-white/[0.08] dark:bg-[#0e1116]"
      aria-labelledby="about-heading"
    >
      <AmbientLightingArc className="pointer-events-none absolute -top-8 right-0 left-0 opacity-75" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <ScrollRevealBlock className="lg:col-span-5">
            <h2
              id="about-heading"
              className="font-display text-2xl font-bold tracking-tight text-[#111315] sm:text-3xl dark:text-[#f3f4f6]"
            >
              Honest signals, official links
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
              Built for college students—never inflated promises or guesswork.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3">
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 dark:border-white/10 dark:bg-[#161a22]">
                <p className="text-xs font-bold text-[#111315] dark:text-[#f3f4f6]">
                  1. What can I apply for?
                </p>
                <p className="mt-0.5 text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                  Filter by skill, degree, batch, and current status.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 dark:border-white/10 dark:bg-[#161a22]">
                <p className="text-xs font-bold text-[#111315] dark:text-[#f3f4f6]">
                  2. Does it lead to an internship?
                </p>
                <p className="mt-0.5 text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                  Pathway labels separate direct roles from hackathons.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3 dark:border-white/10 dark:bg-[#161a22]">
                <p className="text-xs font-bold text-[#111315] dark:text-[#f3f4f6]">
                  3. Where do I apply?
                </p>
                <p className="mt-0.5 text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                  Direct links to verified company career portals.
                </p>
              </div>
            </div>
          </ScrollRevealBlock>

          {/* Interactive Pathway Label Explorer */}
          <ScrollPerspectiveStage className="lg:col-span-7">
            <SpotlightSurface className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-white/10 dark:bg-[#161a22]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#111315] dark:text-[#f3f4f6]">
                  Click a pathway label to preview an example
                </h3>
                <span className="text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                  Interactive guide
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {PATHWAY_EXAMPLES.map((item, idx) => {
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.pathway}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      aria-pressed={active}
                      className={`rounded-full border p-1 transition-all ${
                        active
                          ? 'border-[#111315] bg-[#f7f7f5] ring-1 ring-[#111315] dark:border-[#61cf84] dark:bg-[#11151b] dark:ring-[#61cf84]'
                          : 'border-transparent hover:border-slate-200 dark:hover:border-white/20'
                      }`}
                    >
                      <PathwayBadge pathway={item.pathway} />
                    </button>
                  );
                })}
              </div>

              {/* Live Example Card */}
              <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#11151b]">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 dark:border-white/15 dark:bg-[#f5f6f8]">
                    <img
                      src={selected.logoPath}
                      alt={`${selected.companyName} logo`}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#111315] dark:text-[#f3f4f6]">
                      {selected.programName}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                      {selected.summary}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCompany(selected.companySlug)}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#111315] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#272b30] dark:bg-[#f3f4f6] dark:text-[#0b0d10] dark:hover:bg-white"
                >
                  <span>View {selected.companyName}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </SpotlightSurface>
          </ScrollPerspectiveStage>
        </div>
      </div>
    </section>
  );
};
