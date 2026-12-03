import { useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AboutSection } from './components/AboutSection';
import { CompanyMarqueeStrip } from './components/CompanyMarqueeStrip';
import { DiscoverySection } from './components/DiscoverySection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { HowItWorksSection } from './components/HowItWorksSection';
import { OpportunityDetailModal } from './components/OpportunityDetailModal';
import { ResourcesSection } from './components/ResourcesSection';
import { SavedSection } from './components/SavedSection';
import { groupOpportunitiesByCompany } from './data/companyLogos';
import { OPPORTUNITIES } from './data/opportunities';
import { useSavedOpportunities } from './hooks/useSavedOpportunities';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import type { FilterState, Opportunity } from './types/opportunity';
import {
  INITIAL_FILTER_STATE,
  filterOpportunities,
} from './utils/filterOpportunities';

export function App() {
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTER_STATE);
  const [selectedCompanySlug, setSelectedCompanySlug] = useState<string | null>(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#company=')) {
      return decodeURIComponent(hash.slice('#company='.length));
    }
    return null;
  });
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<Opportunity | null>(() => {
      const hash = window.location.hash;
      if (hash.startsWith('#opportunity=')) {
        const id = decodeURIComponent(hash.slice('#opportunity='.length));
        return OPPORTUNITIES.find((item) => item.id === id) ?? null;
      }
      return null;
    });

  const { savedIds, savedCount, toggleSave, removeSaved } =
    useSavedOpportunities();

  const { scrollToElement } = useSmoothScroll(Boolean(selectedOpportunity));
  const [scrollRequest, setScrollRequest] = useState<{
    target: string;
    seq: number;
  } | null>(null);

  useEffect(() => {
    if (!scrollRequest) return;
    scrollToElement(scrollRequest.target);
  }, [scrollRequest, scrollToElement]);

  // Keep URL hash in sync with selected company or opportunity detail
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#opportunity=')) {
        const id = decodeURIComponent(hash.slice('#opportunity='.length));
        const match = OPPORTUNITIES.find((item) => item.id === id) ?? null;
        setSelectedOpportunity(match);
      } else if (hash.startsWith('#company=')) {
        setSelectedOpportunity(null);
        setSelectedCompanySlug(
          decodeURIComponent(hash.slice('#company='.length)),
        );
      } else {
        if (selectedOpportunity) setSelectedOpportunity(null);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [selectedOpportunity]);

  const handleSelectCompany = (slug: string | null) => {
    setSelectedCompanySlug(slug);
    if (slug) {
      window.history.replaceState(
        null,
        '',
        `#company=${encodeURIComponent(slug)}`,
      );
    } else if (window.location.hash.startsWith('#company=')) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      );
    }
  };

  const openOpportunityDetail = (opportunity: Opportunity) => {
    setSelectedOpportunity(opportunity);
    window.history.replaceState(
      null,
      '',
      `#opportunity=${encodeURIComponent(opportunity.id)}`,
    );
  };

  const closeOpportunityDetail = () => {
    setSelectedOpportunity(null);
    if (selectedCompanySlug) {
      window.history.replaceState(
        null,
        '',
        `#company=${encodeURIComponent(selectedCompanySlug)}`,
      );
    } else if (window.location.hash.startsWith('#opportunity=')) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      );
    }
  };

  const filteredOpportunities = useMemo(
    () => filterOpportunities(OPPORTUNITIES, filters, savedIds),
    [filters, savedIds],
  );

  const savedOpportunities = useMemo(
    () => OPPORTUNITIES.filter((item) => savedIds.includes(item.id)),
    [savedIds],
  );

  const companyCount = useMemo(
    () => groupOpportunitiesByCompany(OPPORTUNITIES).length,
    [],
  );

  const directCount = useMemo(
    () => OPPORTUNITIES.filter((item) => item.kind === 'direct_opening').length,
    [],
  );

  const programsCount = useMemo(
    () => OPPORTUNITIES.filter((item) => item.kind === 'program').length,
    [],
  );

  const handleHeroSearchChange = (value: string) => {
    setFilters((prev) => ({ ...prev, search: value }));
    if (value.trim().length > 0) {
      setSelectedCompanySlug(null);
    }
  };

  const handleExploreSubmit = () => {
    setScrollRequest((prev) => ({ target: '#opportunities', seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleJumpToSaved = () => {
    setScrollRequest((prev) => ({ target: '#saved', seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleSelectCompanyFromHero = (slug: string) => {
    handleSelectCompany(slug);
    setScrollRequest((prev) => ({ target: '#opportunities', seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleJumpToDirectFromHero = () => {
    handleSelectCompany(null);
    setFilters((prev) => ({ ...prev, viewTab: 'direct' }));
    setScrollRequest((prev) => ({ target: '#opportunities', seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTER_STATE);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-white text-[#111315] dark:bg-[#0b0d10] dark:text-[#f3f4f6]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#1f2937] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>

        <Header savedCount={savedCount} onJumpToSaved={handleJumpToSaved} />

        <main id="main-content">
          <Hero
            searchQuery={filters.search}
            onSearchChange={handleHeroSearchChange}
            onExploreSubmit={handleExploreSubmit}
            onSelectCompanyFromHero={handleSelectCompanyFromHero}
            onJumpToDirect={handleJumpToDirectFromHero}
            totalCount={OPPORTUNITIES.length}
            directCount={directCount}
            companyCount={companyCount}
          />

          <CompanyMarqueeStrip />

          <DiscoverySection
            allOpportunities={OPPORTUNITIES}
            opportunities={filteredOpportunities}
            totalCount={OPPORTUNITIES.length}
            directCount={directCount}
            programsCount={programsCount}
            savedIds={savedIds}
            filters={filters}
            selectedCompanySlug={selectedCompanySlug}
            onSelectCompany={handleSelectCompany}
            onRequestScroll={() =>
              setScrollRequest((prev) => ({
                target: '#opportunities',
                seq: (prev?.seq ?? 0) + 1,
              }))
            }
            onUpdateFilters={setFilters}
            onClearFilters={handleClearFilters}
            onToggleSave={toggleSave}
            onSelectOpportunity={openOpportunityDetail}
          />

          <SavedSection
            savedOpportunities={savedOpportunities}
            onRemoveSaved={removeSaved}
            onViewDetails={openOpportunityDetail}
          />

          <HowItWorksSection onSelectCompany={handleSelectCompanyFromHero} />

          <ResourcesSection />

          <AboutSection onSelectCompany={handleSelectCompanyFromHero} />
        </main>

        <Footer />

        <OpportunityDetailModal
          opportunity={selectedOpportunity}
          isSaved={
            selectedOpportunity ? savedIds.includes(selectedOpportunity.id) : false
          }
          onClose={closeOpportunityDetail}
          onToggleSave={toggleSave}
        />
      </div>
    </MotionConfig>
  );
}

export default App;
