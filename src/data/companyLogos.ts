import type { Opportunity } from '../types/opportunity';

export interface CompanyGroupMeta {
  slug: string;
  displayName: string;
  logoPath: string;
  heroIconPath?: string;
  subtitle?: string;
}

const GOVERNMENT_COMPANIES = new Set([
  'Ministry of Education & AICTE',
  'AICTE India',
  'MoHUA & AICTE',
  'Ministry of Electronics & IT',
  'C-DAC',
]);

export const COMPANY_META_BY_NAME: Record<string, CompanyGroupMeta> = {
  Amazon: {
    slug: 'amazon',
    displayName: 'Amazon',
    logoPath: '/logos/amazon.svg',
    heroIconPath: '/logos/amazon.svg',
  },
  Google: {
    slug: 'google',
    displayName: 'Google',
    logoPath: '/logos/google.svg',
    heroIconPath: '/logos/google-g.svg',
  },
  Microsoft: {
    slug: 'microsoft',
    displayName: 'Microsoft',
    logoPath: '/logos/microsoft-alt.svg',
    heroIconPath: '/logos/microsoft.svg',
  },
  Salesforce: {
    slug: 'salesforce',
    displayName: 'Salesforce',
    logoPath: '/logos/salesforce.svg',
    heroIconPath: '/logos/salesforce.svg',
  },
  Uber: {
    slug: 'uber',
    displayName: 'Uber',
    logoPath: '/logos/uber-alt.svg',
    heroIconPath: '/logos/uber-modern.svg',
  },
  Flipkart: {
    slug: 'flipkart',
    displayName: 'Flipkart',
    logoPath: '/logos/flipkart.svg',
    heroIconPath: '/logos/flipkart.svg',
  },
  Adobe: {
    slug: 'adobe',
    displayName: 'Adobe',
    logoPath: '/logos/adobe.svg',
    heroIconPath: '/logos/adobe.svg',
  },
  'Goldman Sachs': {
    slug: 'goldman-sachs',
    displayName: 'Goldman Sachs',
    logoPath: '/logos/goldman-sachs.svg',
    heroIconPath: '/logos/goldman-sachs.svg',
  },
  Atlassian: {
    slug: 'atlassian',
    displayName: 'Atlassian',
    logoPath: '/logos/atlassian.svg',
  },
  'JPMorgan Chase': {
    slug: 'jpmorgan-chase',
    displayName: 'JPMorgan Chase',
    logoPath: '/logos/jpmorgan-wordmark.svg',
  },
  Qualcomm: {
    slug: 'qualcomm',
    displayName: 'Qualcomm',
    logoPath: '/logos/qualcomm-wordmark.svg',
  },
  NVIDIA: {
    slug: 'nvidia',
    displayName: 'NVIDIA',
    logoPath: '/logos/nvidia.svg',
  },
  Oracle: {
    slug: 'oracle',
    displayName: 'Oracle',
    logoPath: '/logos/oracle.svg',
  },
  Cisco: {
    slug: 'cisco',
    displayName: 'Cisco',
    logoPath: '/logos/cisco.svg',
  },
  ServiceNow: {
    slug: 'servicenow',
    displayName: 'ServiceNow',
    logoPath: '/logos/servicenow.svg',
  },
  Intuit: {
    slug: 'intuit',
    displayName: 'Intuit',
    logoPath: '/logos/intuit.svg',
  },
  PayPal: {
    slug: 'paypal',
    displayName: 'PayPal',
    logoPath: '/logos/paypal.svg',
  },
  'Walmart Global Tech': {
    slug: 'walmart-global-tech',
    displayName: 'Walmart Global Tech',
    logoPath: '/logos/walmart.svg',
  },
  'Booking.com': {
    slug: 'booking-com',
    displayName: 'Booking.com',
    logoPath: '/logos/booking.svg',
  },
  Infosys: {
    slug: 'infosys',
    displayName: 'Infosys',
    logoPath: '/logos/infosys.svg',
  },
  'Tata Consultancy Services': {
    slug: 'tcs',
    displayName: 'Tata Consultancy Services',
    logoPath: '/logos/tcs.svg',
  },
  'Major League Hacking': {
    slug: 'mlh',
    displayName: 'Major League Hacking',
    logoPath: '/logos/mlh.svg',
    heroIconPath: '/logos/mlh.svg',
  },
  'Outreachy (Software Freedom Conservancy)': {
    slug: 'outreachy',
    displayName: 'Outreachy',
    logoPath: '/logos/outreachy.svg',
  },
  'The Linux Foundation': {
    slug: 'linux-foundation',
    displayName: 'The Linux Foundation',
    logoPath: '/logos/linux-foundation.svg',
  },
  GitHub: {
    slug: 'github',
    displayName: 'GitHub',
    logoPath: '/logos/github.svg',
    heroIconPath: '/logos/github.svg',
  },
  Postman: {
    slug: 'postman',
    displayName: 'Postman',
    logoPath: '/logos/postman.svg',
  },
  'GirlScript Foundation': {
    slug: 'girlscript',
    displayName: 'GirlScript Foundation',
    logoPath: '/logos/girlscript.svg',
  },
};

export const GOVERNMENT_GROUP_META: CompanyGroupMeta = {
  slug: 'government-and-aicte',
  displayName: 'Government & National Portals',
  logoPath: '/logos/govt-india.svg',
  subtitle: 'AICTE · Smart India Hackathon · TULIP · MeitY · C-DAC',
};

export function getCompanyGroupMeta(companyName: string): CompanyGroupMeta {
  if (GOVERNMENT_COMPANIES.has(companyName)) {
    return GOVERNMENT_GROUP_META;
  }
  const found = COMPANY_META_BY_NAME[companyName];
  if (found) return found;
  return {
    slug: companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    displayName: companyName,
    logoPath: '/logos/govt-india.svg',
  };
}

export interface CompanyDirectoryGroup {
  meta: CompanyGroupMeta;
  opportunities: Opportunity[];
}

export function groupOpportunitiesByCompany(
  opportunities: Opportunity[],
): CompanyDirectoryGroup[] {
  const map = new Map<string, CompanyDirectoryGroup>();

  for (const opp of opportunities) {
    const meta = getCompanyGroupMeta(opp.company);
    const existing = map.get(meta.slug);
    if (existing) {
      existing.opportunities.push(opp);
    } else {
      map.set(meta.slug, { meta, opportunities: [opp] });
    }
  }

  return Array.from(map.values());
}
