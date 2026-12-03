export type ResourceCategory =
  | 'All'
  | 'Company Careers'
  | 'AICTE Portal'
  | 'Government'
  | 'Open Source'
  | 'Communities'
  | 'University';

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  'All',
  'Company Careers',
  'AICTE Portal',
  'Government',
  'Open Source',
  'Communities',
  'University',
];

export interface ResourceLinkItem {
  id: string;
  title: string;
  tag: string;
  url: string;
  category: Exclude<ResourceCategory, 'All'>;
  logoPath?: string;
}

export const RESOURCE_ITEMS: ResourceLinkItem[] = [
  {
    id: 'res-google-careers',
    title: 'Google Careers',
    tag: 'Student & STEP roles',
    url: 'https://www.google.com/about/careers/applications/students/',
    category: 'Company Careers',
    logoPath: '/logos/google-g.svg',
  },
  {
    id: 'res-microsoft-careers',
    title: 'Microsoft Careers',
    tag: 'Explore & SWE interns',
    url: 'https://careers.microsoft.com/v2/global/en/students',
    category: 'Company Careers',
    logoPath: '/logos/microsoft.svg',
  },
  {
    id: 'res-amazon-jobs',
    title: 'Amazon Jobs',
    tag: 'University SDE recruiting',
    url: 'https://atoz.amazon/en-us/jobs/career-programs/university/internships?origurl=https%3A%2F%2Fwww.amazon.jobs%2Fteams%2Finternships-for-students&origref=https%3A%2F%2Fwww.google.com%2F&adobe_mc=MCMID%3D51808924846989601642470696528841130390%7CMCORGID%3DCCBC879D5572070E7F000101%2540AdobeOrg%7CTS%3D1796269794',
    category: 'Company Careers',
    logoPath: '/logos/amazon.svg',
  },
  {
    id: 'res-aicte',
    title: 'AICTE Internship Portal',
    tag: 'National student listings',
    url: 'https://internship.aicte-india.org/',
    category: 'AICTE Portal',
    logoPath: '/logos/govt-india.svg',
  },
  {
    id: 'res-meity',
    title: 'MeitY Digital India',
    tag: 'IT ministry internships',
    url: 'https://intern.meity.gov.in/',
    category: 'Government',
    logoPath: '/logos/govt-india.svg',
  },
  {
    id: 'res-tulip',
    title: 'TULIP Portal',
    tag: 'Smart City & ULB roles',
    url: 'https://tulip.urban.gov.in/',
    category: 'Government',
    logoPath: '/logos/govt-india.svg',
  },
  {
    id: 'res-cdac',
    title: 'C-DAC Portals',
    tag: 'R&D & HPC trainees',
    url: 'https://www.cdac.in/',
    category: 'Government',
    logoPath: '/logos/govt-india.svg',
  },
  {
    id: 'res-gsoc',
    title: 'Google Summer of Code',
    tag: 'Mentored OSS projects',
    url: 'https://summerofcode.withgoogle.com/',
    category: 'Open Source',
    logoPath: '/logos/google-g.svg',
  },
  {
    id: 'res-outreachy',
    title: 'Outreachy',
    tag: 'Paid remote OSS interns',
    url: 'https://www.outreachy.org/',
    category: 'Open Source',
    logoPath: '/logos/outreachy.svg',
  },
  {
    id: 'res-lfx',
    title: 'LFX Mentorship',
    tag: 'Cloud-native & Linux terms',
    url: 'https://lfx.linuxfoundation.org/tools/mentorship/',
    category: 'Open Source',
    logoPath: '/logos/linux-foundation.svg',
  },
  {
    id: 'res-github',
    title: 'GitHub Education',
    tag: 'Campus Experts & Pack',
    url: 'https://education.github.com/',
    category: 'Communities',
    logoPath: '/logos/github.svg',
  },
  {
    id: 'res-mlh',
    title: 'MLH Fellowship',
    tag: '12-week engineering pods',
    url: 'https://fellowship.mlh.io/',
    category: 'Communities',
    logoPath: '/logos/mlh.svg',
  },
  {
    id: 'res-postman',
    title: 'Postman Student',
    tag: 'API certifications & leaders',
    url: 'https://www.postman.com/student-program/',
    category: 'Communities',
    logoPath: '/logos/postman.svg',
  },
  {
    id: 'res-campus-cell',
    title: 'College Placement Cell',
    tag: 'On-campus company drives',
    url: '#opportunities',
    category: 'University',
  },
  {
    id: 'res-campus-boards',
    title: 'University Career Boards',
    tag: 'Handshake & campus portals',
    url: '#opportunities',
    category: 'University',
  },
];
