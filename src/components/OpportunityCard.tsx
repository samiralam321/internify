import React from 'react';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Code2,
  ExternalLink,
  Layers,
  Users,
} from 'lucide-react';
import type { Opportunity } from '../types/opportunity';
import { PathwayBadge, StatusBadge } from './StatusBadges';

interface OpportunityCardProps {
  opportunity: Opportunity;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onViewDetails: (opportunity: Opportunity) => void;
  variantIndex?: number;
}

type CardHeaderVariant = 0 | 1 | 2;

function resolveHeaderVariant(id: string, variantIndex?: number): CardHeaderVariant {
  if (typeof variantIndex === 'number') {
    return (variantIndex % 3) as CardHeaderVariant;
  }
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 3) as CardHeaderVariant;
}

const CardHeaderArt: React.FC<{ variant: CardHeaderVariant; id: string }> = ({
  variant,
  id,
}) => {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');

  if (variant === 0) {
    // Variant 0: Deep obsidian-emerald canvas with luminous emerald silk ribbon wave
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#081512_0%,#0f2922_58%,#133b2e_100%)]"
      >
        <div className="absolute -top-12 -right-10 h-44 w-56 rounded-full bg-[#34d399]/25 blur-2xl" />
        <svg
          viewBox="0 0 360 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id={`silk-a-${safeId}`} x1="120" y1="0" x2="350" y2="140" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#86EFAC" stopOpacity="0.65" />
              <stop offset="48%" stopColor="#34D399" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.04" />
            </linearGradient>
            <linearGradient id={`silk-b-${safeId}`} x1="180" y1="-10" x2="360" y2="160" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D1FAE5" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M118 0C168 42 214 68 360 54V164C276 156 205 112 162 56C140 28 126 12 118 0Z"
            fill={`url(#silk-a-${safeId})`}
          />
          <path
            d="M174 0C226 38 278 52 360 28V98C294 114 232 82 174 0Z"
            fill={`url(#silk-b-${safeId})`}
          />
          <path
            d="M135 2C194 56 254 76 358 58"
            stroke="#A7F3D0"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
        </svg>
      </div>
    );
  }

  if (variant === 1) {
    // Variant 1: Soft pearl-mint frost canvas with sculpted 3D emerald 4-point star
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#f8fbf9_0%,#edf6f0_56%,#dbeee2_100%)] dark:bg-[linear-gradient(135deg,#17231e_0%,#111b17_58%,#0d1612_100%)]"
      >
        <div className="absolute -top-8 right-4 h-36 w-36 rounded-full bg-[#86efac]/35 blur-2xl dark:bg-[#34d399]/18" />
        <svg
          viewBox="0 0 140 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute -top-2 right-11 h-28 w-28 opacity-95 drop-shadow-[0_14px_20px_rgba(22,101,52,0.16)]"
        >
          <defs>
            <linearGradient id={`star-tl-${safeId}`} x1="20" y1="20" x2="75" y2="75" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ECFDF5" />
              <stop offset="100%" stopColor="#A7F3D0" />
            </linearGradient>
            <linearGradient id={`star-tr-${safeId}`} x1="75" y1="15" x2="125" y2="75" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#86EFAC" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
            <linearGradient id={`star-bl-${safeId}`} x1="20" y1="75" x2="75" y2="125" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="100%" stopColor="#4ADE80" />
            </linearGradient>
            <linearGradient id={`star-br-${safeId}`} x1="75" y1="75" x2="125" y2="125" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="100%" stopColor="#15803D" />
            </linearGradient>
          </defs>
          {/* Sculpted 3D 4-point star */}
          <path d="M75 10L88 62L75 75V10Z" fill={`url(#star-tr-${safeId})`} />
          <path d="M75 10L62 62L75 75V10Z" fill={`url(#star-tl-${safeId})`} />
          <path d="M135 75L88 62L75 75H135Z" fill={`url(#star-tr-${safeId})`} />
          <path d="M135 75L88 88L75 75H135Z" fill={`url(#star-br-${safeId})`} />
          <path d="M75 135L88 88L75 75V135Z" fill={`url(#star-br-${safeId})`} />
          <path d="M75 135L62 88L75 75V135Z" fill={`url(#star-bl-${safeId})`} />
          <path d="M15 75L62 88L75 75H15Z" fill={`url(#star-bl-${safeId})`} />
          <path d="M15 75L62 62L75 75H15Z" fill={`url(#star-tl-${safeId})`} />
        </svg>
      </div>
    );
  }

  // Variant 2: Deep midnight slate architectural glass facade with warm amber/emerald highlights
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#0d141b_0%,#142029_60%,#0f1c22_100%)]"
    >
      <div className="absolute -right-8 -bottom-8 h-40 w-44 rounded-full bg-[#38bdf8]/15 blur-2xl" />
      <svg
        viewBox="0 0 360 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`arch-face-${safeId}`} x1="215" y1="30" x2="360" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E2F3B" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0C141A" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        {/* Angled architectural glass wing */}
        <path d="M225 46L326 14L360 32V180H225V46Z" fill={`url(#arch-face-${safeId})`} />
        <path d="M326 14L360 32V180H326V14Z" fill="#0B1319" fillOpacity="0.85" />
        {/* Crisp building edge highlight */}
        <path d="M225 46L326 14L326 180" stroke="#6EE7B7" strokeOpacity="0.32" strokeWidth="1.2" />
        {/* Subtle window mullions */}
        <path d="M248 39V180M274 31V180M300 23V180" stroke="#94A3B8" strokeOpacity="0.16" strokeWidth="1" />
        <path d="M225 82L326 52M225 118L326 88M225 154L326 124" stroke="#94A3B8" strokeOpacity="0.16" strokeWidth="1" />
        {/* Warm horizon glow reflection lines */}
        <path d="M236 106L320 81" stroke="#FBBF24" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M280 124L320 112" stroke="#FBBF24" strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </div>
  );
};

export const OpportunityCard: React.FC<OpportunityCardProps> = ({
  opportunity,
  isSaved,
  onToggleSave,
  onViewDetails,
  variantIndex,
}) => {
  const officialUrl =
    opportunity.isDirectApplicationConfirmed && opportunity.officialApplicationUrl
      ? opportunity.officialApplicationUrl
      : opportunity.officialProgramUrl;

  const primaryLinkLabel = opportunity.isDirectApplicationConfirmed
    ? 'Apply officially'
    : 'Official site';

  const variant = resolveHeaderVariant(opportunity.id, variantIndex);
  const isDarkHeader = variant === 0 || variant === 2;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_14px_34px_-12px_rgba(15,23,42,0.09)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_18px_40px_-12px_rgba(15,23,42,0.14)] dark:border-white/[0.1] dark:bg-[#161a22] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] dark:hover:border-white/20">
      {/* Top Atmospheric Canopy Header */}
      <div className="relative flex min-h-[196px] flex-none flex-col justify-between overflow-hidden rounded-b-2xl px-5 pt-5 pb-5 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.14)]">
        <CardHeaderArt variant={variant} id={opportunity.id} />

        <div className="relative z-10 flex flex-1 flex-col justify-between">
          {/* Eyebrow + Title + Bookmark */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p
                className={`truncate text-[11px] font-bold tracking-[0.08em] uppercase ${
                  isDarkHeader
                    ? 'text-white/75'
                    : 'text-[#4b5563] dark:text-[#cbd5e1]'
                }`}
              >
                {opportunity.company}
              </p>
              <h3
                className={`mt-0.5 line-clamp-2 font-display text-[17px] font-bold leading-snug tracking-tight ${
                  isDarkHeader
                    ? 'text-white'
                    : 'text-[#111315] dark:text-[#f3f4f6]'
                }`}
              >
                {opportunity.programName}
              </h3>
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
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                isDarkHeader
                  ? isSaved
                    ? 'border-emerald-400/50 bg-emerald-400/20 text-[#61cf84]'
                    : 'border-white/20 bg-white/10 text-white/90 backdrop-blur-xs hover:bg-white/20 hover:text-white'
                  : isSaved
                    ? 'border-[#bbf7d0] bg-[#ecfdf3] text-[#166534] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#61cf84]'
                    : 'border-black/10 bg-white/80 text-slate-700 backdrop-blur-xs hover:bg-white hover:text-[#111315] dark:border-white/15 dark:bg-white/10 dark:text-[#e2e8f0] dark:hover:bg-white/20'
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Status + Pathway Badges */}
          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            <StatusBadge
              status={opportunity.status}
              tone={isDarkHeader ? 'dark' : 'auto'}
            />
            <PathwayBadge
              pathway={opportunity.pathway}
              tone={isDarkHeader ? 'dark' : 'auto'}
            />
          </div>

          {/* Short Description */}
          <p
            className={`mt-3 line-clamp-2 text-[13px] leading-relaxed ${
              isDarkHeader
                ? 'text-white/80'
                : 'text-[#4b5563] dark:text-[#cbd5e1]'
            }`}
          >
            {opportunity.shortDescription}
          </p>
        </div>
      </div>

      {/* Lower Crisp Metadata & CTA Zone */}
      <div className="flex flex-1 flex-col justify-between bg-white px-5 pt-4 pb-5 dark:bg-[#161a22]">
        <dl className="space-y-2.5 text-xs text-[#4b5563] dark:text-[#a1a9b8]">
          {/* Categories */}
          <div className="flex items-center gap-2.5">
            <Users
              className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Category</dt>
            <dd className="flex flex-wrap gap-1.5">
              {opportunity.categories.slice(0, 2).map((cat) => (
                <span
                  key={cat}
                  className="rounded-full bg-slate-100/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-white/[0.08] dark:text-[#e5e7eb]"
                >
                  {cat}
                </span>
              ))}
            </dd>
          </div>

          {/* Eligibility */}
          <div className="flex items-center gap-2.5">
            <Code2
              className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Eligibility</dt>
            <dd className="truncate" title={opportunity.eligibility.join(', ')}>
              {opportunity.eligibility.slice(0, 2).join(' · ')}
            </dd>
          </div>

          {/* Deadline */}
          <div className="flex items-center gap-2.5">
            <Calendar
              className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Deadline</dt>
            <dd className="truncate">{opportunity.deadlineLabel}</dd>
          </div>

          {/* Key Benefits */}
          <div className="flex items-start gap-2.5 pt-0.5">
            <Layers
              className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Benefits</dt>
            <dd className="flex flex-wrap gap-1.5">
              {opportunity.benefits.slice(0, 3).map((benefit) => (
                <span
                  key={benefit}
                  className="rounded-full border border-slate-200/90 bg-slate-50/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-[#11151b] dark:text-[#cbd5e1]"
                >
                  {benefit}
                </span>
              ))}
            </dd>
          </div>
        </dl>

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onViewDetails(opportunity)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-4 text-xs font-semibold text-[#111315] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1e2430]"
          >
            <span>View details</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <a
            href={officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#66e393] to-[#47cc78] px-4 text-xs font-semibold text-[#082412] shadow-[0_4px_14px_rgba(71,204,120,0.28)] transition-all hover:brightness-105"
          >
            <span>{primaryLinkLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
};
