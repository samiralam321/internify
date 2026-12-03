import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  X,
} from 'lucide-react';
import {
  type CompanyDirectoryGroup,
  groupOpportunitiesByCompany,
} from '../data/companyLogos';
import {
  APPLICATION_STATUSES,
  BENEFIT_TAGS,
  ELIGIBILITY_OPTIONS,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_TYPES,
  type ApplicationStatus,
  type BenefitTag,
  type DiscoveryViewTab,
  type EligibilityOption,
  type FilterState,
  type Opportunity,
  type OpportunityCategory,
  type OpportunityType,
} from '../types/opportunity';
import { countActiveFilters } from '../utils/filterOpportunities';
import { OpportunityCard } from './OpportunityCard';
import { ScrollRevealBlock, SpotlightSurface } from './ScrollMotion';

interface DiscoverySectionProps {
  allOpportunities: Opportunity[];
  opportunities: Opportunity[];
  totalCount: number;
  directCount: number;
  programsCount: number;
  savedIds: string[];
  filters: FilterState;
  selectedCompanySlug: string | null;
  onSelectCompany: (slug: string | null) => void;
  onRequestScroll: () => void;
  onUpdateFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  onClearFilters: () => void;
  onToggleSave: (id: string) => void;
  onSelectOpportunity: (opportunity: Opportunity) => void;
}

function toggleArrayItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
}

export const DiscoverySection: React.FC<DiscoverySectionProps> = ({
  allOpportunities,
  opportunities,
  totalCount,
  directCount,
  programsCount,
  savedIds,
  filters,
  selectedCompanySlug,
  onSelectCompany,
  onRequestScroll,
  onUpdateFilters,
  onClearFilters,
  onToggleSave,
  onSelectOpportunity,
}) => {
  const [showCategories, setShowCategories] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [displayMode, setDisplayMode] = useState<'companies' | 'list'>('companies');
  const [showAllForSelectedCompany, setShowAllForSelectedCompany] = useState(false);

  const activeFilterCount = countActiveFilters(filters);
  const advancedCount =
    filters.opportunityTypes.length +
    filters.eligibilities.length +
    filters.statuses.length +
    filters.benefits.length;

  const companyGroups: CompanyDirectoryGroup[] = useMemo(
    () => groupOpportunitiesByCompany(opportunities),
    [opportunities],
  );

  const allCompanyGroups: CompanyDirectoryGroup[] = useMemo(
    () => groupOpportunitiesByCompany(allOpportunities),
    [allOpportunities],
  );

  const selectedGroup = useMemo(() => {
    if (!selectedCompanySlug) return null;
    const filteredMatch = companyGroups.find(
      (g) => g.meta.slug === selectedCompanySlug,
    );
    const fullMatch = allCompanyGroups.find(
      (g) => g.meta.slug === selectedCompanySlug,
    );
    if (!fullMatch) return null;
    return {
      meta: fullMatch.meta,
      filteredOpportunities: filteredMatch ? filteredMatch.opportunities : [],
      allCompanyOpportunities: fullMatch.opportunities,
    };
  }, [selectedCompanySlug, companyGroups, allCompanyGroups]);

  const viewTabs: { id: DiscoveryViewTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: totalCount },
    { id: 'direct', label: 'Direct Internships', count: directCount },
    { id: 'programs', label: 'Programs & Challenges', count: programsCount },
    { id: 'saved', label: 'Saved', count: savedIds.length },
  ];

  const handleOpenCompany = (slug: string) => {
    setShowAllForSelectedCompany(false);
    onSelectCompany(slug);
    onRequestScroll();
  };

  const handleBackToCompanies = () => {
    setShowAllForSelectedCompany(false);
    onSelectCompany(null);
  };

  const toggleCategory = (category: OpportunityCategory) => {
    onUpdateFilters((prev) => ({
      ...prev,
      categories: toggleArrayItem(prev.categories, category),
    }));
  };

  const toggleType = (type: OpportunityType) => {
    onUpdateFilters((prev) => ({
      ...prev,
      opportunityTypes: toggleArrayItem(prev.opportunityTypes, type),
    }));
  };

  const toggleEligibility = (eligibility: EligibilityOption) => {
    onUpdateFilters((prev) => ({
      ...prev,
      eligibilities: toggleArrayItem(prev.eligibilities, eligibility),
    }));
  };

  const toggleStatus = (status: ApplicationStatus) => {
    onUpdateFilters((prev) => ({
      ...prev,
      statuses: toggleArrayItem(prev.statuses, status),
    }));
  };

  const toggleBenefit = (benefit: BenefitTag) => {
    onUpdateFilters((prev) => ({
      ...prev,
      benefits: toggleArrayItem(prev.benefits, benefit),
    }));
  };

  const effectiveCompanyOpportunities = selectedGroup
    ? showAllForSelectedCompany || selectedGroup.filteredOpportunities.length === 0
      ? selectedGroup.allCompanyOpportunities
      : selectedGroup.filteredOpportunities
    : [];

  return (
    <section
      id="opportunities"
      className="bg-[#f8fafc]/70 pt-6 pb-10 [overflow-anchor:none] sm:pt-7 sm:pb-14 dark:bg-[#0e1116]"
      aria-labelledby="explore-heading"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Clean, compact Section Header */}
        <ScrollRevealBlock>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="explore-heading"
                className="font-display text-2xl font-bold tracking-tight text-[#111315] sm:text-3xl dark:text-[#f3f4f6]"
              >
                Explore opportunities
              </h2>
              <p className="mt-1 text-sm text-[#5a6577] dark:text-[#a1a9b8]">
                Click a company logo to view all verified internships and programs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-[#5a6577] tabular-nums dark:text-[#a1a9b8]"
              >
                {selectedGroup ? (
                  <>
                    <span className="font-semibold text-[#111315] dark:text-[#f3f4f6]">
                      {effectiveCompanyOpportunities.length}
                    </span>{' '}
                    at {selectedGroup.meta.displayName}
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[#111315] dark:text-[#f3f4f6]">
                      {companyGroups.length}
                    </span>{' '}
                    {companyGroups.length === 1 ? 'company' : 'companies'} ·{' '}
                    {opportunities.length} listings
                  </>
                )}
              </div>

              {!selectedGroup && filters.viewTab !== 'saved' && (
                <div
                  className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 dark:border-white/15 dark:bg-[#161a22]"
                  role="group"
                  aria-label="Browse view mode"
                >
                  <button
                    type="button"
                    onClick={() => setDisplayMode('companies')}
                    aria-pressed={displayMode === 'companies'}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      displayMode === 'companies'
                        ? 'bg-[#111315] text-white dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                        : 'text-[#5a6577] hover:text-[#111315] dark:text-[#a1a9b8] dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Companies</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDisplayMode('list')}
                    aria-pressed={displayMode === 'list'}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      displayMode === 'list'
                        ? 'bg-[#111315] text-white dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                        : 'text-[#5a6577] hover:text-[#111315] dark:text-[#a1a9b8] dark:hover:text-white'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>All cards</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </ScrollRevealBlock>

        {/* Single Sleek Control Bar (Tabs + Search + Collapsible Categories/Filters) */}
        <div
          id="categories"
          className="mt-5 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-4 dark:border-white/10 dark:bg-[#161a22]"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Compact Tabs */}
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Opportunity collection view"
            >
              {viewTabs.map((tab) => {
                const active = filters.viewTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onSelectCompany(null);
                      onUpdateFilters((prev) => ({ ...prev, viewTab: tab.id }));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                      active
                        ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                        : 'border-slate-200 bg-[#f8fafc] text-[#5a6577] hover:border-slate-300 hover:bg-white hover:text-[#111315] dark:border-white/10 dark:bg-[#11151b] dark:text-[#a1a9b8] dark:hover:border-white/20 dark:hover:text-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                        active
                          ? 'bg-white/15 text-white dark:bg-black/15 dark:text-[#0b0d10]'
                          : 'bg-white text-slate-600 dark:bg-white/10 dark:text-[#a1a9b8]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Compact Search + Categories + Filters */}
            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
              <div className="relative min-w-[180px] flex-1 lg:w-48 xl:w-56">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <label htmlFor="discovery-search-input" className="sr-only">
                  Filter by company, skill, or graduation year
                </label>
                <input
                  id="discovery-search-input"
                  type="search"
                  enterKeyHint="search"
                  value={filters.search}
                  onChange={(e) => {
                    onUpdateFilters((prev) => ({ ...prev, search: e.target.value }));
                  }}
                  placeholder="Search company, skill, year..."
                  className="h-9 w-full rounded-full border border-slate-200 bg-[#f8fafc] pr-8 pl-8.5 text-base text-[#111315] placeholder:text-slate-400 focus:border-[#111315] focus:bg-white focus:outline-none sm:text-xs dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:placeholder:text-[#6b7280] dark:focus:border-white/40"
                />
                {filters.search && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateFilters((prev) => ({ ...prev, search: '' }))
                    }
                    aria-label="Clear text filter"
                    className="absolute top-1/2 right-2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowCategories((prev) => !prev)}
                aria-expanded={showCategories}
                aria-controls="category-filter-panel"
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  showCategories || filters.categories.length > 0
                    ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                    : 'border-slate-200 bg-white text-[#111315] hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]'
                }`}
              >
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Categories</span>
                {filters.categories.length > 0 && (
                  <span className="rounded-full bg-white/20 px-1.5 text-[11px] font-semibold tabular-nums dark:bg-black/15">
                    {filters.categories.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowAdvancedFilters((prev) => !prev)}
                aria-expanded={showAdvancedFilters}
                aria-controls="advanced-filter-panel"
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  showAdvancedFilters || advancedCount > 0
                    ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                    : 'border-slate-200 bg-white text-[#111315] hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Filters</span>
                {advancedCount > 0 && (
                  <span className="rounded-full bg-white/20 px-1.5 text-[11px] font-semibold tabular-nums dark:bg-black/15">
                    {advancedCount}
                  </span>
                )}
              </button>

              {(activeFilterCount > 0 || selectedCompanySlug) && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectCompany(null);
                    onClearFilters();
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-[#5a6577] transition-colors hover:bg-slate-50 hover:text-[#111315] dark:border-white/15 dark:bg-[#11151b] dark:text-[#a1a9b8] dark:hover:bg-[#1f2530] dark:hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Multi-select Categories Row */}
          {showCategories && (
            <div
              id="category-filter-panel"
              className="mt-3 border-t border-slate-100 pt-3 dark:border-white/[0.08]"
            >
              <div className="flex flex-wrap gap-1.5">
                {OPPORTUNITY_CATEGORIES.map((category) => {
                  const selected = filters.categories.includes(category);
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleCategory(category)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                          : 'border-slate-200 bg-[#f8fafc] text-[#5a6577] hover:border-slate-300 hover:bg-white hover:text-[#111315] dark:border-white/15 dark:bg-[#11151b] dark:text-[#a1a9b8] dark:hover:border-white/25 dark:hover:text-white'
                      }`}
                    >
                      {category}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Multi-Dimensional Filters */}
          {showAdvancedFilters && (
            <div
              id="advanced-filter-panel"
              className="mt-3 grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 md:grid-cols-2 lg:grid-cols-4 dark:border-white/[0.08]"
            >
              <fieldset>
                <legend className="mb-2 text-[11px] font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
                  Opportunity type
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {OPPORTUNITY_TYPES.map((type) => {
                    const selected = filters.opportunityTypes.includes(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleType(type)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#11151b] dark:text-[#d1d5db] dark:hover:bg-[#1f2530]'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-[11px] font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
                  Eligibility
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {ELIGIBILITY_OPTIONS.map((elig) => {
                    const selected = filters.eligibilities.includes(elig);
                    return (
                      <button
                        key={elig}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleEligibility(elig)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#11151b] dark:text-[#d1d5db] dark:hover:bg-[#1f2530]'
                        }`}
                      >
                        {elig}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-[11px] font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
                  Application status
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {APPLICATION_STATUSES.map((status) => {
                    const selected = filters.statuses.includes(status);
                    return (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleStatus(status)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#11151b] dark:text-[#d1d5db] dark:hover:bg-[#1f2530]'
                        }`}
                      >
                        {status}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset>
                <legend className="mb-2 text-[11px] font-semibold tracking-wider text-[#5a6577] uppercase dark:text-[#a1a9b8]">
                  Benefits
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {BENEFIT_TAGS.map((benefit) => {
                    const selected = filters.benefits.includes(benefit);
                    return (
                      <button
                        key={benefit}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleBenefit(benefit)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#111315] bg-[#111315] text-white dark:border-[#f3f4f6] dark:bg-[#f3f4f6] dark:text-[#0b0d10]'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:bg-[#11151b] dark:text-[#d1d5db] dark:hover:bg-[#1f2530]'
                        }`}
                      >
                        {benefit}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          )}
        </div>

        {/* 1) SELECTED COMPANY VIEW */}
        {selectedGroup ? (
          <div className="mt-6">
            <div className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.07)] sm:flex-row sm:items-center sm:px-6 sm:py-5 dark:border-white/10 dark:bg-[#161a22] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)]">
              {/* Right-side angled architectural brand facade matching editorial banner */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 hidden w-[36%] overflow-hidden sm:block"
                style={{
                  clipPath: 'polygon(24% 0, 100% 0, 100% 100%, 0 100%)',
                }}
              >
                <div className="absolute inset-0 bg-[linear-gradient(135deg,#243440_0%,#121c24_52%,#0b1218_100%)]" />
                <svg
                  viewBox="0 0 360 120"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full"
                >
                  <path d="M90 120L198 18L360 54V120H90Z" fill="#0E171E" fillOpacity="0.88" />
                  <path d="M198 18L198 120" stroke="#94A3B8" strokeOpacity="0.28" strokeWidth="1.2" />
                  <path d="M90 120L198 18L360 54" stroke="#CBD5E1" strokeOpacity="0.32" strokeWidth="1.2" />
                  <path d="M126 120V86M150 120V63M174 120V41M228 120V25M258 120V32M288 120V39M318 120V45" stroke="#94A3B8" strokeOpacity="0.16" strokeWidth="1" />
                  <path d="M126 88L198 46L335 76" stroke="#FBBF24" strokeOpacity="0.38" strokeWidth="1.2" />
                  <path d="M150 105L198 76L305 100" stroke="#34D399" strokeOpacity="0.25" strokeWidth="1" />
                </svg>
                <span className="absolute top-4 right-7 rotate-[10deg] font-display text-lg font-bold tracking-tight text-white/85 select-none">
                  {selectedGroup.meta.displayName}
                </span>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleBackToCompanies}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-4 text-xs font-semibold text-[#111315] shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-[#11151b] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>All companies</span>
                </button>

                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border shadow-xs ${
                      selectedGroup.meta.heroIconPath === '/logos/uber-modern.svg'
                        ? 'border-black/15 bg-black p-0'
                        : 'border-slate-200/90 bg-[#f8fafc] p-2.5 dark:border-white/15 dark:bg-[#f1f5f9]'
                    }`}
                  >
                    <img
                      src={selectedGroup.meta.heroIconPath ?? selectedGroup.meta.logoPath}
                      alt={`${selectedGroup.meta.displayName} logo`}
                      className={
                        selectedGroup.meta.heroIconPath === '/logos/uber-modern.svg'
                          ? 'h-full w-full object-cover'
                          : 'max-h-full max-w-full object-contain'
                      }
                    />
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#111315] dark:text-[#f3f4f6]">
                      {selectedGroup.meta.displayName}
                    </h3>
                    <p className="text-xs text-[#5a6577] dark:text-[#a1a9b8]">
                      {selectedGroup.meta.subtitle ??
                        `${effectiveCompanyOpportunities.length} verified ${
                          effectiveCompanyOpportunities.length === 1
                            ? 'opportunity'
                            : 'opportunities'
                        }`}
                    </p>
                  </div>
                </div>
              </div>

              {selectedGroup.filteredOpportunities.length <
                selectedGroup.allCompanyOpportunities.length &&
                selectedGroup.filteredOpportunities.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setShowAllForSelectedCompany((prev) => !prev)
                    }
                    className="relative z-20 inline-flex h-9 items-center rounded-full border border-slate-200 bg-white/95 px-4 text-xs font-semibold text-[#111315] shadow-xs backdrop-blur-sm hover:bg-slate-100 dark:border-white/15 dark:bg-[#11151b]/95 dark:text-[#f3f4f6]"
                  >
                    {showAllForSelectedCompany
                      ? `Show matching (${selectedGroup.filteredOpportunities.length})`
                      : `Show all (${selectedGroup.allCompanyOpportunities.length})`}
                  </button>
                )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {effectiveCompanyOpportunities.map((opportunity, idx) => (
                <OpportunityCard
                  key={opportunity.id}
                  opportunity={opportunity}
                  variantIndex={idx}
                  isSaved={savedIds.includes(opportunity.id)}
                  onToggleSave={onToggleSave}
                  onViewDetails={onSelectOpportunity}
                />
              ))}
            </div>
          </div>
        ) : opportunities.length === 0 ? (
          /* 2) EMPTY STATE */
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-white/10 dark:bg-[#161a22]">
            <p className="font-display text-lg font-semibold text-[#111315] dark:text-[#f3f4f6]">
              No opportunities match your filters.
            </p>
            <p className="mt-1.5 text-sm text-[#5a6577] dark:text-[#a1a9b8]">
              Try changing your search or clearing some filters.
            </p>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#111315] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#272b30] dark:bg-[#f3f4f6] dark:text-[#0b0d10]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>
        ) : displayMode === 'list' || filters.viewTab === 'saved' ? (
          /* 3) OPTIONAL LIST VIEW / SAVED TAB */
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {opportunities.map((opportunity, idx) => (
              <OpportunityCard
                key={opportunity.id}
                opportunity={opportunity}
                variantIndex={idx}
                isSaved={savedIds.includes(opportunity.id)}
                onToggleSave={onToggleSave}
                onViewDetails={onSelectOpportunity}
              />
            ))}
          </div>
        ) : (
          /* 4) DEFAULT: CLEAN MINIMAL BIG COMPANY LOGO GRID */
          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {companyGroups.map((group, groupIdx) => {
              const count = group.opportunities.length;

              return (
                <ScrollRevealBlock
                  key={group.meta.slug}
                  delay={Math.min(groupIdx * 0.025, 0.25)}
                  yOffset={18}
                  amount={0.05}
                >
                  <SpotlightSurface className="h-full rounded-2xl border border-slate-200/90 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_28px_rgba(17,19,21,0.06)] dark:border-white/[0.1] dark:bg-[#161a22] dark:hover:border-white/25 dark:hover:shadow-[0_10px_28px_rgba(0,0,0,0.45)]">
                    <button
                      type="button"
                      onClick={() => handleOpenCompany(group.meta.slug)}
                      aria-label={`View ${count} ${count === 1 ? 'listing' : 'listings'} from ${group.meta.displayName}`}
                      className="group relative flex h-full w-full flex-col items-center justify-between p-3.5 text-center sm:p-5"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-2.5 right-2.5 hidden h-7 w-7 items-center justify-center rounded-full border border-transparent text-slate-400 transition-colors group-hover:border-slate-200 group-hover:bg-[#f8fafc] group-hover:text-[#111315] sm:inline-flex dark:text-[#6b7280] dark:group-hover:border-white/15 dark:group-hover:bg-white/10 dark:group-hover:text-white"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </span>

                      <div className="flex h-18 w-full items-center justify-center sm:h-24">
                        <div className="inline-flex h-14 w-36 items-center justify-center rounded-xl px-3 py-2 sm:h-16 sm:w-40 dark:bg-[#f1f5f9]/95 dark:ring-1 dark:ring-white/15">
                          <img
                            src={group.meta.logoPath}
                            alt={`${group.meta.displayName} logo`}
                            loading="lazy"
                            className="max-h-10 w-auto max-w-full object-contain transition-transform duration-200 group-hover:scale-[1.03] sm:max-h-12"
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex w-full flex-col items-center gap-1.5 border-t border-slate-100 pt-3 text-center sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-2 sm:text-left dark:border-white/[0.08]">
                        <h3 className="w-full truncate font-display text-xs font-bold text-[#111315] sm:w-auto sm:text-sm dark:text-[#f3f4f6]">
                          {group.meta.displayName}
                        </h3>

                        <span className="shrink-0 rounded-full bg-[#f3f4f6] px-2.5 py-0.5 text-[11px] font-semibold text-[#374151] tabular-nums dark:bg-white/[0.08] dark:text-[#d1d5db]">
                          {count} {count === 1 ? 'listing' : 'listings'}
                        </span>
                      </div>
                    </button>
                  </SpotlightSurface>
                </ScrollRevealBlock>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
