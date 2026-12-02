import type { FilterState, Opportunity } from '../types/opportunity';

export const INITIAL_FILTER_STATE: FilterState = {
  search: '',
  viewTab: 'all',
  categories: [],
  opportunityTypes: [],
  eligibilities: [],
  statuses: [],
  benefits: [],
};

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  if (filters.viewTab !== 'all') count += 1;
  count += filters.categories.length;
  count += filters.opportunityTypes.length;
  count += filters.eligibilities.length;
  count += filters.statuses.length;
  count += filters.benefits.length;
  return count;
}

export function filterOpportunities(
  items: Opportunity[],
  filters: FilterState,
  savedIds: string[],
): Opportunity[] {
  const query = filters.search.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.viewTab === 'direct' && item.kind !== 'direct_opening') {
      return false;
    }
    if (filters.viewTab === 'programs' && item.kind !== 'program') {
      return false;
    }
    if (filters.viewTab === 'saved' && !savedIds.includes(item.id)) {
      return false;
    }

    if (
      filters.categories.length > 0 &&
      !filters.categories.some((cat) => item.categories.includes(cat))
    ) {
      return false;
    }

    if (
      filters.opportunityTypes.length > 0 &&
      !filters.opportunityTypes.includes(item.opportunityType)
    ) {
      return false;
    }

    if (
      filters.eligibilities.length > 0 &&
      !filters.eligibilities.every((elig) => item.eligibility.includes(elig))
    ) {
      return false;
    }

    if (
      filters.statuses.length > 0 &&
      !filters.statuses.includes(item.status)
    ) {
      return false;
    }

    if (
      filters.benefits.length > 0 &&
      !filters.benefits.every((benefit) => item.benefits.includes(benefit))
    ) {
      return false;
    }

    if (query.length > 0) {
      const searchableParts = [
        item.programName,
        item.company,
        item.opportunityType,
        item.shortDescription,
        item.whoCanApply,
        item.pathway,
        item.location ?? '',
        ...item.categories,
        ...item.skills,
        ...(item.graduationYears ?? []),
        ...item.benefits,
        ...item.eligibility,
      ];
      const haystack = searchableParts.join(' ').toLowerCase();
      const tokens = query.split(/\s+/).filter(Boolean);
      const matchesAllTokens = tokens.every((token) => haystack.includes(token));
      if (!matchesAllTokens) return false;
    }

    return true;
  });
}
