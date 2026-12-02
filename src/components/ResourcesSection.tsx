import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Building2, GraduationCap } from 'lucide-react';
import {
  RESOURCE_CATEGORIES,
  RESOURCE_ITEMS,
  type ResourceCategory,
} from '../data/resources';
import { ScrollRevealBlock, SpotlightSurface } from './ScrollMotion';

export const ResourcesSection: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<ResourceCategory>('All');

  const visibleItems = useMemo(() => {
    if (activeCategory === 'All') return RESOURCE_ITEMS;
    return RESOURCE_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  return (
    <section
      id="resources"
      className="border-t border-black/[0.06] bg-white py-12 sm:py-16 dark:border-white/[0.08] dark:bg-[#0b0d10]"
      aria-labelledby="resources-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ScrollRevealBlock>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2
                id="resources-heading"
                className="font-display text-2xl font-bold tracking-tight text-[#111315] sm:text-3xl dark:text-[#f3f4f6]"
              >
                More ways to find internships
              </h2>
              <p className="mt-1.5 text-sm text-[#5a6577] dark:text-[#a1a9b8]">
                Official portals and student networks outside this directory.
              </p>
            </div>

            <span className="text-xs font-medium text-[#5a6577] tabular-nums dark:text-[#a1a9b8]">
              {visibleItems.length} verified{' '}
              {visibleItems.length === 1 ? 'portal' : 'portals'}
            </span>
          </div>

          {/* Interactive Channel Filter Pills */}
          <div
            className="mt-6 flex flex-wrap gap-2"
            role="tablist"
            aria-label="Filter external internship portals"
          >
            {RESOURCE_CATEGORIES.map((category) => {
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCategory(category)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                    selected
                      ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                      : 'border-slate-200 bg-[#f8fafc] text-[#5a6577] hover:border-slate-300 hover:bg-white hover:text-[#111315] dark:border-white/15 dark:bg-[#161a22] dark:text-[#a1a9b8] dark:hover:border-white/25 dark:hover:text-white'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </ScrollRevealBlock>

        {/* Clean, uniform logo-first interactive cards */}
        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const isInternal = item.url.startsWith('#');
            const IconFallback =
              item.category === 'University' ? GraduationCap : Building2;

            const cardBody = (
              <div className="flex h-full items-center justify-between gap-3.5 p-4">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-[#f8fafc] p-2 dark:border-white/15 dark:bg-[#f5f6f8]">
                    {item.logoPath ? (
                      <img
                        src={item.logoPath}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <IconFallback
                        className="h-5 w-5 text-[#111315]"
                        aria-hidden="true"
                      />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-display text-sm font-bold text-[#111315] dark:text-[#f3f4f6]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                      {item.tag}
                    </p>
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-[#5a6577] transition-colors group-hover:border-[#111315] group-hover:bg-[#111315] group-hover:text-white dark:border-white/15 dark:bg-[#11151b] dark:text-[#a1a9b8] dark:group-hover:border-[#61cf84] dark:group-hover:bg-[#61cf84] dark:group-hover:text-[#0b0d10]"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            );

            return (
              <SpotlightSurface
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-xs dark:border-white/10 dark:bg-[#161a22] dark:hover:border-white/25"
              >
                {isInternal ? (
                  <a
                    href={item.url}
                    className="group block h-full no-underline"
                  >
                    {cardBody}
                  </a>
                ) : (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block h-full no-underline"
                  >
                    {cardBody}
                  </a>
                )}
              </SpotlightSurface>
            );
          })}
        </div>
      </div>
    </section>
  );
};
