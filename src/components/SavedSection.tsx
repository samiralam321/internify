import React from 'react';
import { Bookmark, ExternalLink, Trash2 } from 'lucide-react';
import type { Opportunity } from '../types/opportunity';
import { CompanyMark } from './CompanyMark';
import { ScrollRevealBlock } from './ScrollMotion';
import { PathwayBadge, StatusBadge } from './StatusBadges';

interface SavedSectionProps {
  savedOpportunities: Opportunity[];
  onRemoveSaved: (id: string) => void;
  onViewDetails: (opportunity: Opportunity) => void;
}

export const SavedSection: React.FC<SavedSectionProps> = ({
  savedOpportunities,
  onRemoveSaved,
  onViewDetails,
}) => {
  return (
    <section
      id="saved"
      className="border-t border-slate-100 bg-white py-10 sm:py-12 dark:border-white/[0.08] dark:bg-[#0b0d10]"
      aria-labelledby="saved-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ScrollRevealBlock>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="saved-heading"
                className="font-display text-xl font-bold tracking-tight text-[#1f2937] sm:text-2xl dark:text-[#f3f4f6]"
              >
                Saved opportunities
              </h2>
              <p className="mt-1 text-sm text-[#5a6577] dark:text-[#a1a9b8]">
                Bookmarked in your browser so you can revisit them without an account.
              </p>
            </div>
            {savedOpportunities.length > 0 && (
              <span className="rounded-full bg-[#ecfdf3] px-3 py-1 text-xs font-semibold text-[#166534] tabular-nums dark:bg-emerald-950/60 dark:text-[#61cf84]">
                {savedOpportunities.length} saved
              </span>
            )}
          </div>
        </ScrollRevealBlock>

        {savedOpportunities.length === 0 ? (
          <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#f8fafc]/60 px-6 py-9 text-center dark:border-white/15 dark:bg-[#161a22]/60">
            <Bookmark className="h-6 w-6 text-slate-400" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-medium text-[#5a6577] dark:text-[#a1a9b8]">
              Nothing saved yet. Bookmark opportunities you want to revisit.
            </p>
          </div>
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            {savedOpportunities.map((item) => {
              const officialUrl =
                item.isDirectApplicationConfirmed && item.officialApplicationUrl
                  ? item.officialApplicationUrl
                  : item.officialProgramUrl;

              return (
                <li
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-white/10 dark:bg-[#161a22]"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <CompanyMark
                      name={item.company}
                      short={item.companyShort}
                      brandColor={item.brandColor}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                        {item.company}
                      </p>
                      <h3 className="truncate font-display text-sm font-bold text-[#1f2937] dark:text-[#f3f4f6]">
                        {item.programName}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={item.status} />
                        <PathwayBadge pathway={item.pathway} />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => onViewDetails(item)}
                      className="inline-flex h-8 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-[#1f2937] hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
                    >
                      Details
                    </button>
                    <a
                      href={officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open official website for ${item.programName}`}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#61cf84] px-3 text-xs font-semibold text-[#13221a] hover:bg-[#4ec273]"
                    >
                      <span>Official</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(item.id)}
                      aria-label={`Remove ${item.programName} from saved`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-white/15 dark:text-[#a1a9b8] dark:hover:border-red-800 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
