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

type CardHeaderVariant = 0 | 1 | 2 | 3;

function resolveHeaderVariant(id: string, variantIndex?: number): CardHeaderVariant {
  if (typeof variantIndex === 'number') {
    return (variantIndex % 4) as CardHeaderVariant;
  }
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 4) as CardHeaderVariant;
}

const CardHeaderArt: React.FC<{ variant: CardHeaderVariant; id: string }> = ({
  variant,
  id,
}) => {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');

  if (variant === 0) {
    // Variant 0: Soft ivory-sage wash with curved botanical sage leaf arc
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fcfdfc_0%,#f4f8f4_58%,#e7f0e9_100%)] dark:bg-[linear-gradient(135deg,#151c18_0%,#111814_58%,#0d1511_100%)]"
      >
        <div className="absolute -top-10 -right-10 h-44 w-48 rounded-full bg-[#9ab89e]/28 blur-2xl dark:bg-[#4b7a58]/22" />
        <svg
          viewBox="0 0 360 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id={`sage-arc-${safeId}`} x1="170" y1="0" x2="360" y2="170" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#86A78B" stopOpacity="0.18" />
              <stop offset="55%" stopColor="#6B8E72" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#4F7056" stopOpacity="0.52" />
            </linearGradient>
          </defs>
          <path
            d="M208 0C226 58 274 102 360 112V180H214C202 128 214 58 292 22C318 10 342 4 360 0H208Z"
            fill={`url(#sage-arc-${safeId})`}
          />
          <circle
            cx="316"
            cy="126"
            r="62"
            fill="#6E8F75"
            fillOpacity="0.16"
          />
        </svg>
      </div>
    );
  }

  if (variant === 1) {
    // Variant 1: Crisp alabaster-mint canvas with faint architectural micro-grid fade
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fdfefd_0%,#f5f9f6_60%,#ecf3ee_100%)] dark:bg-[linear-gradient(135deg,#161c18_0%,#121814_60%,#0f1612_100%)]"
      >
        <svg
          viewBox="0 0 360 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full opacity-75 dark:opacity-35"
        >
          <defs>
            <pattern
              id={`sage-grid-${safeId}`}
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke="#7D9B83"
                strokeOpacity="0.22"
                strokeWidth="0.8"
              />
            </pattern>
            <radialGradient id={`sage-grid-mask-${safeId}`} cx="85%" cy="18%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <mask id={`sage-grid-alpha-${safeId}`}>
              <rect width="360" height="180" fill={`url(#sage-grid-mask-${safeId})`} />
            </mask>
          </defs>
          <rect
            width="360"
            height="180"
            fill={`url(#sage-grid-${safeId})`}
            mask={`url(#sage-grid-alpha-${safeId})`}
          />
        </svg>
      </div>
    );
  }

  if (variant === 2) {
    // Variant 2: Warm ivory-sage canvas with delicate topographic contour lines
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fcfdfb_0%,#f3f8f4_58%,#e8f1ea_100%)] dark:bg-[linear-gradient(135deg,#151c17_0%,#111713_58%,#0e1510_100%)]"
      >
        <div className="absolute -top-10 -right-10 h-40 w-44 rounded-full bg-[#a3bfa7]/22 blur-2xl dark:bg-[#4b7a58]/18" />
        <svg
          viewBox="0 0 360 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <g stroke="#7A9A80" strokeOpacity="0.28" strokeWidth="1">
            <path d="M188 -6C204 38 232 62 272 78C308 92 332 118 346 168" />
            <path d="M210 -6C224 32 250 54 286 68C318 80 340 104 354 148" />
            <path d="M232 -6C244 26 268 46 300 58C328 69 348 90 362 128" />
            <path d="M254 -6C265 20 286 38 314 48C338 57 354 74 366 106" />
            <path d="M278 -6C288 15 306 29 330 37C348 43 360 56 368 82" />
          </g>
        </svg>
      </div>
    );
  }

  // Variant 3: Parchment-sage canvas with misty layered sage ridge silhouette
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[linear-gradient(135deg,#fcfdfb_0%,#f4f8f5_58%,#e7f0e9_100%)] dark:bg-[linear-gradient(135deg,#151c18_0%,#111814_58%,#0d1511_100%)]"
    >
      <div className="absolute -right-8 -bottom-8 h-36 w-48 rounded-full bg-[#8dab92]/24 blur-2xl dark:bg-[#4b7a58]/20" />
      <svg
        viewBox="0 0 360 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`ridge-a-${safeId}`} x1="250" y1="84" x2="360" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#94B299" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#5D7F64" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id={`ridge-b-${safeId}`} x1="210" y1="110" x2="360" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C9D82" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4A6B52" stopOpacity="0.42" />
          </linearGradient>
        </defs>
        <path
          d="M196 180L248 134L276 146L318 96L344 114L360 92V180H196Z"
          fill={`url(#ridge-a-${safeId})`}
        />
        <path
          d="M158 180L224 148L256 158L302 126L334 142L360 124V180H158Z"
          fill={`url(#ridge-b-${safeId})`}
        />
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

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#e2ebe4] bg-[#fcfdfc] shadow-[0_14px_34px_-12px_rgba(22,42,28,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#c9dacd] hover:shadow-[0_18px_40px_-12px_rgba(22,42,28,0.13)] dark:border-white/[0.1] dark:bg-[#151a17] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] dark:hover:border-emerald-400/25">
      {/* Top Atmospheric Canopy Header */}
      <div className="relative flex min-h-[196px] flex-none flex-col justify-between overflow-hidden rounded-b-2xl border-b border-[#dde8df]/80 px-5 pt-5 pb-5 shadow-[0_6px_18px_-8px_rgba(22,42,28,0.1)] dark:border-white/[0.08]">
        <CardHeaderArt variant={variant} id={opportunity.id} />

        <div className="relative z-10 flex flex-1 flex-col justify-between">
          {/* Eyebrow + Title + Bookmark */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold tracking-[0.08em] text-[#4b5c50] uppercase dark:text-[#a8beb0]">
                {opportunity.company}
              </p>
              <h3 className="mt-0.5 line-clamp-2 font-display text-[17px] font-bold leading-snug tracking-tight text-[#111315] dark:text-[#f3f4f6]">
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
                isSaved
                  ? 'border-[#bbf7d0] bg-[#ecfdf3] text-[#166534] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#61cf84]'
                  : 'border-black/10 bg-white/85 text-slate-700 backdrop-blur-xs hover:bg-white hover:text-[#111315] dark:border-white/15 dark:bg-white/10 dark:text-[#e2e8f0] dark:hover:bg-white/20'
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
            <StatusBadge status={opportunity.status} />
            <PathwayBadge pathway={opportunity.pathway} />
          </div>

          {/* Short Description */}
          <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[#4b5563] dark:text-[#cbd5e1]">
            {opportunity.shortDescription}
          </p>
        </div>
      </div>

      {/* Lower Crisp Metadata & CTA Zone */}
      <div className="flex flex-1 flex-col justify-between bg-[#fcfdfc] px-5 pt-4 pb-5 dark:bg-[#151a17]">
        <dl className="space-y-2.5 text-xs text-[#4b5563] dark:text-[#a1a9b8]">
          {/* Categories */}
          <div className="flex items-center gap-2.5">
            <Users
              className="h-3.5 w-3.5 shrink-0 text-[#6e8274] dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Category</dt>
            <dd className="flex flex-wrap gap-1.5">
              {opportunity.categories.slice(0, 2).map((cat) => (
                <span
                  key={cat}
                  className="rounded-full bg-[#eef3ef] px-2.5 py-0.5 text-[11px] font-medium text-[#2c3b31] dark:bg-white/[0.08] dark:text-[#e5e7eb]"
                >
                  {cat}
                </span>
              ))}
            </dd>
          </div>

          {/* Eligibility */}
          <div className="flex items-center gap-2.5">
            <Code2
              className="h-3.5 w-3.5 shrink-0 text-[#6e8274] dark:text-slate-500"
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
              className="h-3.5 w-3.5 shrink-0 text-[#6e8274] dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Deadline</dt>
            <dd className="truncate">{opportunity.deadlineLabel}</dd>
          </div>

          {/* Key Benefits */}
          <div className="flex items-start gap-2.5 pt-0.5">
            <Layers
              className="mt-1 h-3.5 w-3.5 shrink-0 text-[#6e8274] dark:text-slate-500"
              aria-hidden="true"
            />
            <dt className="sr-only">Benefits</dt>
            <dd className="flex flex-wrap gap-1.5">
              {opportunity.benefits.slice(0, 3).map((benefit) => (
                <span
                  key={benefit}
                  className="rounded-full border border-[#dce6de] bg-[#f4f8f5] px-2.5 py-0.5 text-[11px] font-medium text-[#2c3b31] dark:border-white/10 dark:bg-[#11151b] dark:text-[#cbd5e1]"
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
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#d9e4dc] bg-white px-4 text-xs font-semibold text-[#111315] shadow-2xs transition-colors hover:border-[#b7cbbd] hover:bg-[#f4f8f5] dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1e2430]"
          >
            <span>View details</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <a
            href={officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-b from-[#28723d] to-[#1e5b2f] px-4 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(30,91,47,0.24)] transition-all hover:brightness-110 dark:from-[#2d8245] dark:to-[#216434]"
          >
            <span>{primaryLinkLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
};
