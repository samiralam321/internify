import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import { ScrollRevealBlock, SpotlightSurface } from './ScrollMotion';

interface HowItWorksSectionProps {
  onSelectCompany: (slug: string) => void;
}

const STEPS = [
  {
    number: '1',
    title: 'Find an opportunity',
    description:
      'Search for programs that match your skills, interests, and graduation year.',
    previewTitle: 'Pick a company or filter by skill',
    previewLogos: [
      { name: 'Amazon', logo: '/logos/amazon.svg', slug: 'amazon' },
      { name: 'Google', logo: '/logos/google-g.svg', slug: 'google' },
      { name: 'Microsoft', logo: '/logos/microsoft.svg', slug: 'microsoft' },
      { name: 'Uber', logo: '/logos/uber-modern.svg', slug: 'uber' },
    ],
    badgeText: '28 verified organizations',
  },
  {
    number: '2',
    title: 'Check the details',
    description:
      'Understand the eligibility, benefits, deadlines, and selection process before applying.',
    previewTitle: 'Clear pathway & honest status',
    previewLogos: [
      { name: 'Flipkart', logo: '/logos/flipkart.svg', slug: 'flipkart' },
      { name: 'Salesforce', logo: '/logos/salesforce.svg', slug: 'salesforce' },
    ],
    badgeText: 'Direct intern vs. pathway labeled',
  },
  {
    number: '3',
    title: 'Apply officially',
    description: "Go directly to the company's official application page.",
    previewTitle: 'Zero middlemen or fake forms',
    previewLogos: [
      { name: 'Adobe', logo: '/logos/adobe.svg', slug: 'adobe' },
      { name: 'GitHub', logo: '/logos/github.svg', slug: 'github' },
    ],
    badgeText: 'Official career portal links',
  },
];

export const HowItWorksSection: React.FC<HowItWorksSectionProps> = ({
  onSelectCompany,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const currentStep = STEPS[activeIndex];

  return (
    <section
      id="how-it-works"
      className="border-t border-black/[0.06] bg-[#f7f7f5] py-12 sm:py-16 dark:border-white/[0.08] dark:bg-[#0e1116]"
      aria-labelledby="how-it-works-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ScrollRevealBlock>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2
              id="how-it-works-heading"
              className="font-display text-2xl font-bold tracking-tight text-[#111315] sm:text-3xl dark:text-[#f3f4f6]"
            >
              How it works
            </h2>
            <p className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
              Three steps from discovery to official application
            </p>
          </div>
        </ScrollRevealBlock>

        <div className="mt-6 grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Interactive 3-step selector */}
          <ol className="space-y-3 lg:col-span-7">
            {STEPS.map((step, idx) => {
              const active = idx === activeIndex;
              return (
                <li key={step.number}>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-current={active ? 'step' : undefined}
                    className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all sm:p-5 ${
                      active
                        ? 'border-[#111315] bg-white shadow-xs dark:border-[#61cf84] dark:bg-[#161a22]'
                        : 'border-black/[0.07] bg-white/60 hover:border-black/20 hover:bg-white dark:border-white/[0.08] dark:bg-[#161a22]/60 dark:hover:border-white/20 dark:hover:bg-[#161a22]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[#111315] text-white dark:bg-[#61cf84] dark:text-[#0b0d10]'
                          : 'bg-[#ecfdf3] text-[#166534] dark:bg-emerald-950/60 dark:text-[#61cf84]'
                      }`}
                    >
                      {step.number}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-[#111315] dark:text-[#f3f4f6]">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
                        {step.description}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Interactive Live Preview Panel with Company Logos */}
          <div className="lg:col-span-5">
            <SpotlightSurface className="h-full rounded-2xl border border-black/[0.08] bg-white p-6 shadow-xs dark:border-white/10 dark:bg-[#161a22]">
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ecfdf3] px-3 py-1 text-xs font-semibold text-[#166534] dark:bg-emerald-950/60 dark:text-[#61cf84]">
                      {activeIndex === 0 && (
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {activeIndex === 1 && (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {activeIndex === 2 && (
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{currentStep.badgeText}</span>
                    </span>
                    <span className="text-xs font-semibold text-[#5a6577] tabular-nums dark:text-[#a1a9b8]">
                      Step {currentStep.number} / 3
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-bold text-[#111315] dark:text-[#f3f4f6]">
                    {currentStep.previewTitle}
                  </h3>

                  {/* Clickable real logo chips */}
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {currentStep.previewLogos.map((company) => (
                      <button
                        key={company.slug}
                        type="button"
                        onClick={() => onSelectCompany(company.slug)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#f8fafc] px-3 py-2 text-xs font-semibold text-[#111315] transition-colors hover:border-[#111315] hover:bg-white dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:border-[#61cf84]"
                      >
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-white p-0.5">
                          <img
                            src={company.logo}
                            alt=""
                            aria-hidden="true"
                            className="max-h-full max-w-full object-contain"
                          />
                        </span>
                        <span>{company.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4 dark:border-white/[0.08]">
                  <a
                    href="#opportunities"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111315] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#272b30] dark:bg-[#f3f4f6] dark:text-[#0b0d10] dark:hover:bg-white"
                  >
                    <span>Browse all companies</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </SpotlightSurface>
          </div>
        </div>
      </div>
    </section>
  );
};
