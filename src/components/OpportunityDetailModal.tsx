import React, { useEffect, useRef } from 'react';
import {
  Bookmark,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Opportunity } from '../types/opportunity';
import { CompanyMark } from './CompanyMark';
import { PathwayBadge, StatusBadge } from './StatusBadges';

interface OpportunityDetailModalProps {
  opportunity: Opportunity | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (id: string) => void;
}

export const OpportunityDetailModal: React.FC<OpportunityDetailModalProps> = ({
  opportunity,
  isSaved,
  onClose,
  onToggleSave,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (opportunity) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      if (!dialog.open) {
        dialog.showModal();
      }
      closeButtonRef.current?.focus();
    } else if (dialog.open) {
      dialog.close();
      previousFocusRef.current?.focus();
    }
  }, [opportunity]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  if (!opportunity) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  const ctaUrl =
    opportunity.isDirectApplicationConfirmed && opportunity.officialApplicationUrl
      ? opportunity.officialApplicationUrl
      : opportunity.officialProgramUrl;

  const ctaText = opportunity.isDirectApplicationConfirmed
    ? 'Apply on official website'
    : 'Visit official program website';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      data-lenis-prevent
      aria-labelledby="detail-modal-title"
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-[#1f2937] shadow-xl dark:border-white/15 dark:bg-[#161a22] dark:text-[#f3f4f6]"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur-sm sm:px-6 dark:border-white/[0.08] dark:bg-[#161a22]/95">
        <div className="flex min-w-0 items-center gap-3.5">
          <CompanyMark
            name={opportunity.company}
            short={opportunity.companyShort}
            brandColor={opportunity.brandColor}
            size="lg"
          />
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
              {opportunity.company}
            </p>
            <h2
              id="detail-modal-title"
              className="font-display text-xl font-bold leading-tight text-[#1f2937] dark:text-[#f3f4f6]"
            >
              {opportunity.programName}
            </h2>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSave(opportunity.id)}
            aria-pressed={isSaved}
            aria-label={isSaved ? 'Remove from saved' : 'Save opportunity'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
              isSaved
                ? 'border-[#bbf7d0] bg-[#ecfdf3] text-[#166534] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#61cf84]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#d1d5db] dark:hover:bg-[#1f2530]'
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#61cf84] text-[#166534] dark:text-[#61cf84]' : ''}`}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close opportunity details"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-white/15 dark:bg-[#11151b] dark:text-[#a1a9b8] dark:hover:bg-[#1f2530] dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="space-y-6 px-5 py-5 sm:px-6 sm:py-6">
        {/* Category, Status & Pathway Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={opportunity.status} />
          <PathwayBadge pathway={opportunity.pathway} />
          {opportunity.categories.map((cat) => (
            <span
              key={cat}
              className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-white/[0.08] dark:text-[#e5e7eb]"
            >
              {cat}
            </span>
          ))}
        </div>

        {/* Short description */}
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
            Overview
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#1f2937] sm:text-base dark:text-[#e5e7eb]">
            {opportunity.shortDescription}
          </p>
        </div>

        {/* Does it provide a direct internship? */}
        <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4 dark:border-white/[0.1] dark:bg-[#11151b]">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
              Does it provide a direct internship?
            </h3>
            <PathwayBadge pathway={opportunity.pathway} />
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#1f2937] dark:text-[#e5e7eb]">
            {opportunity.pathwayExplanation}
          </p>
        </div>

        {/* Who can apply */}
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
            Who can apply?
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
            {opportunity.whoCanApply}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {opportunity.eligibility.map((item) => (
              <span
                key={item}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-white/15 dark:bg-[#11151b] dark:text-[#d1d5db]"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* What does the program offer */}
        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
            What does the program offer?
          </h3>
          <ul className="mt-2 space-y-1.5">
            {opportunity.whatItOffers.map((offer) => (
              <li
                key={offer}
                className="flex items-start gap-2 text-sm text-[#1f2937] dark:text-[#e5e7eb]"
              >
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#167c42] dark:text-[#61cf84]"
                  aria-hidden="true"
                />
                <span>{offer}</span>
              </li>
            ))}
          </ul>
          {opportunity.skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {opportunity.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-white/[0.08] dark:text-[#d1d5db]"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Verification & Timeline Facts Grid */}
        <dl className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-white/[0.1] dark:bg-[#11151b]">
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                Application status
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#1f2937] dark:text-[#f3f4f6]">
                {opportunity.status === 'Not announced'
                  ? 'Next edition not announced'
                  : opportunity.status}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                Application deadline
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#1f2937] dark:text-[#f3f4f6]">
                {opportunity.deadlineLabel}
              </dd>
            </div>
          </div>

          {opportunity.location && (
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <div>
                <dt className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                  Location
                </dt>
                <dd className="mt-0.5 text-sm text-[#1f2937] dark:text-[#e5e7eb]">
                  {opportunity.location}
                </dd>
              </div>
            </div>
          )}

          {opportunity.duration && (
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <div>
                <dt className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                  Duration
                </dt>
                <dd className="mt-0.5 text-sm text-[#1f2937] dark:text-[#e5e7eb]">
                  {opportunity.duration}
                </dd>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5">
            <Globe className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                Official source
              </dt>
              <dd className="mt-0.5 text-sm text-[#1f2937] dark:text-[#e5e7eb]">
                {opportunity.officialSource}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <div>
              <dt className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
                Last verified date
              </dt>
              <dd className="mt-0.5 text-sm font-medium text-[#1f2937] tabular-nums dark:text-[#f3f4f6]">
                {opportunity.lastVerifiedDate}
              </dd>
            </div>
          </div>
        </dl>

        {opportunity.verificationNote && (
          <p className="text-xs leading-relaxed text-[#5a6577] dark:text-[#a1a9b8]">
            Note: {opportunity.verificationNote}
          </p>
        )}

        {/* Official Application CTA */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-medium text-[#1f2937] transition-colors hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
          >
            Close
          </button>

          <a
            href={ctaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#61cf84] px-6 text-sm font-semibold text-[#13221a] transition-colors hover:bg-[#4ec273]"
          >
            <span>{ctaText}</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </dialog>
  );
};
