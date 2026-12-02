export const OPPORTUNITY_CATEGORIES = [
  'Direct Internships',
  'Hackathons',
  'Hiring Challenges',
  'Coding Competitions',
  'Open-Source Programs',
  'Fellowships and Mentorship',
  'Women in Tech',
  'Government Internships',
  'Student Developer Programs',
] as const;

export type OpportunityCategory = (typeof OPPORTUNITY_CATEGORIES)[number];

export const OPPORTUNITY_TYPES = [
  'Internship',
  'Hackathon',
  'Hiring challenge',
  'Coding competition',
  'Open-source program',
  'Fellowship',
  'Student development program',
] as const;

export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];

export const ELIGIBILITY_OPTIONS = [
  'All college students',
  'Engineering students',
  'Computer science students',
  'Women in tech',
  'Specific graduation year',
  'Eligibility not confirmed',
] as const;

export type EligibilityOption = (typeof ELIGIBILITY_OPTIONS)[number];

export const APPLICATION_STATUSES = [
  'Open',
  'Upcoming',
  'Closed',
  'Not announced',
  'Needs verification',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const BENEFIT_TAGS = [
  'Direct internship',
  'Interview opportunity',
  'PPO opportunity',
  'Stipend',
  'Cash prize',
  'Mentorship',
  'Industry experience',
] as const;

export type BenefitTag = (typeof BENEFIT_TAGS)[number];

export type PathwayIndicator =
  | 'Direct internship'
  | 'Internship pathway'
  | 'Interview opportunity'
  | 'Experience only'
  | 'Not confirmed';

export type OpportunityKind = 'program' | 'direct_opening';

export interface Opportunity {
  id: string;
  programName: string;
  company: string;
  companyShort: string;
  brandColor: string;
  kind: OpportunityKind;
  categories: OpportunityCategory[];
  opportunityType: OpportunityType;
  shortDescription: string;
  whoCanApply: string;
  eligibility: EligibilityOption[];
  graduationYears?: string[];
  whatItOffers: string[];
  benefits: BenefitTag[];
  pathway: PathwayIndicator;
  pathwayExplanation: string;
  status: ApplicationStatus;
  deadlineLabel: string;
  location?: string;
  duration?: string;
  officialProgramUrl: string;
  officialApplicationUrl?: string;
  isDirectApplicationConfirmed: boolean;
  officialSource: string;
  lastVerifiedDate: string;
  skills: string[];
  isRecurring: boolean;
  verificationNote?: string;
}

export type DiscoveryViewTab = 'all' | 'direct' | 'programs' | 'saved';

export interface FilterState {
  search: string;
  viewTab: DiscoveryViewTab;
  categories: OpportunityCategory[];
  opportunityTypes: OpportunityType[];
  eligibilities: EligibilityOption[];
  statuses: ApplicationStatus[];
  benefits: BenefitTag[];
}
