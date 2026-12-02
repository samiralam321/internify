import React from 'react';
import {
  Bookmark,
  Calendar,
  ExternalLink,
  Users,
} from 'lucide-react';
import type { Opportunity } from '../types/opportunity';
import { CompanyMark } from './CompanyMark';
import { PathwayBadge, StatusBadge } from './StatusBadges';

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onViewDetails: (opportunity: Opportunity) => void;
}

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  isSaved,
  onToggleSave,
  onViewDetails,
}) => {
  const officialUrl =
    opportunity.isDirectApplicationConfirmed && opportunity.officialApplicationUrl
      ? opportunity.officialApplicationUrl
      : opportunity.officialProgramUrl;

  const primaryLinkLabel = opportunity.isDirectApplicationConfirmed
    ? 'Apply officially'
    : 'Official site';

  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-white/[0.1] dark:bg-[#161a22] dark:hover:border-white/20">
      <div>
        {/* Top Row: Company Mark + Company Name + Bookmark Button */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <CompanyMark
              name={opportunity.company}
              short={opportunity.companyShort}
              brandColor={opportunity.brandColor}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                {opportunity.company}
              </p>
              <h3 className="font-display text-base font-bold leading-snug text-[#1f2937] dark:text-[#f3f4f6]">
                {opportunity.programName}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleSave(opportunity.id)}
            aria-pressed={isSaved}
            aria-label={
              isSaved
                ? `Remove ${opportunity.programName} from saved`
                : `Save ${opportunity.programName}`
            }
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isSaved
                ? 'border-[#bbf7d0] bg-[#ecfdf3] text-[#166534] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#61cf84]'
                : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 dark:border-white/15 dark:bg-[#11151b] dark:text-[#a1a9b8] dark:hover:border-white/25 dark:hover:text-white'
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${isSaved ? 'fill-[#61cf84] text-[#166534] dark:text-[#61cf84]' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Status + Pathway Badges */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={opportunity.status} />
          <PathwayBadge pathway={opportunity.pathway} />
        </div>

        {/* Short Description */}
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
          {opportunity.shortDescription}
        </p>

        {/* Category + Eligibility + Deadline Metadata */}
        <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-[#5a6577] dark:border-white/[0.08] dark:text-[#a1a9b8]">
          <div className="flex items-start gap-2">
            <dt className="sr-only">Category</dt>
            <dd className="flex flex-wrap gap-1.5">
              {opportunity.categories.slice(0, 2).map((cat) => (
                <span
                  key={cat}
                  className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-white/[0.08] dark:text-[#e5e7eb]"
                >
                  {cat}
                </span>
              ))}
            </dd>
          </div>

          <div className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <dt className="sr-only">Eligibility</dt>
            <dd className="truncate" title={opportunity.eligibility.join(', ')}>
              {opportunity.eligibility.slice(0, 2).join(' · ')}
            </dd>
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <dt className="sr-only">Deadline</dt>
            <dd className="truncate">{opportunity.deadlineLabel}</dd>
          </div>
        </dl>

        {/* Key Benefits */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {opportunity.benefits.slice(0, 3).map((benefit) => (
            <span
              key={benefit}
              className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:bg-[#11151b] dark:text-[#a1a9b8]"
            >
              {benefit}
            </span>
          ))}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-white/[0.08]">
        <button
          type="button"
          onClick={() => onViewDetails(opportunity)}
          className="inline-flex h-9 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-[#1f2937] transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
        >
          View details
        </button>

        <a
          href={officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#61cf84] px-4 text-xs font-semibold text-[#13221a] transition-colors hover:bg-[#4ec273]"
        >
          <span>{primaryLinkLabel}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
};
