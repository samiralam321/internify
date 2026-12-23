// Company identity: how a name written in a job post, or a work-email domain,
// maps to one company. Referrals depend on this file, so only add a domain
// that the company itself issues employee mailboxes on.

/** @type {{slug: string, name: string, domains: string[], aliases?: string[]}[]} */
export const COMPANIES = [
  { slug: 'amazon', name: 'Amazon', domains: ['amazon.com'], aliases: ['aws', 'amazon web services', 'amazon india'] },
  { slug: 'google', name: 'Google', domains: ['google.com'] },
  { slug: 'microsoft', name: 'Microsoft', domains: ['microsoft.com'] },
  { slug: 'salesforce', name: 'Salesforce', domains: ['salesforce.com'] },
  { slug: 'uber', name: 'Uber', domains: ['uber.com'] },
  { slug: 'flipkart', name: 'Flipkart', domains: ['flipkart.com'] },
  { slug: 'adobe', name: 'Adobe', domains: ['adobe.com'] },
  { slug: 'goldman-sachs', name: 'Goldman Sachs', domains: ['gs.com'] },
  { slug: 'atlassian', name: 'Atlassian', domains: ['atlassian.com'] },
  { slug: 'jpmorgan-chase', name: 'JPMorgan Chase', domains: ['jpmorgan.com', 'jpmchase.com', 'chase.com'], aliases: ['jpmorganchase', 'jp morgan', 'jpmorgan', 'jpmc'] },
  { slug: 'qualcomm', name: 'Qualcomm', domains: ['qualcomm.com'] },
  { slug: 'nvidia', name: 'NVIDIA', domains: ['nvidia.com'] },
  { slug: 'oracle', name: 'Oracle', domains: ['oracle.com'] },
  { slug: 'cisco', name: 'Cisco', domains: ['cisco.com'] },
  { slug: 'servicenow', name: 'ServiceNow', domains: ['servicenow.com'] },
  { slug: 'intuit', name: 'Intuit', domains: ['intuit.com'] },
  { slug: 'paypal', name: 'PayPal', domains: ['paypal.com'] },
  { slug: 'walmart-global-tech', name: 'Walmart Global Tech', domains: ['walmart.com', 'walmartlabs.com'], aliases: ['walmart'] },
  { slug: 'booking-com', name: 'Booking.com', domains: ['booking.com'], aliases: ['booking'] },
  { slug: 'infosys', name: 'Infosys', domains: ['infosys.com'] },
  { slug: 'tcs', name: 'Tata Consultancy Services', domains: ['tcs.com'], aliases: ['tcs'] },
  { slug: 'github', name: 'GitHub', domains: ['github.com'] },
  { slug: 'postman', name: 'Postman', domains: ['postman.com'] },
  { slug: 'siemens', name: 'Siemens', domains: ['siemens.com'] },
  { slug: 'ibm', name: 'IBM', domains: ['ibm.com'] },
  { slug: 'apple', name: 'Apple', domains: ['apple.com'] },
  { slug: 'meta', name: 'Meta', domains: ['meta.com', 'fb.com'], aliases: ['facebook'] },
  { slug: 'thales', name: 'Thales', domains: ['thalesgroup.com'] },
  { slug: 'zebra-technologies', name: 'Zebra Technologies', domains: ['zebra.com'], aliases: ['zebra'] },
  { slug: 'electronic-arts', name: 'Electronic Arts', domains: ['ea.com'], aliases: ['ea'] },
  { slug: 'agoda', name: 'Agoda', domains: ['agoda.com'] },
  { slug: 'mathworks', name: 'MathWorks', domains: ['mathworks.com'] },
  { slug: 'franklin-templeton', name: 'Franklin Templeton', domains: ['franklintempleton.com'] },
  { slug: 'iqvia', name: 'IQVIA', domains: ['iqvia.com'] },
  { slug: 'dnv', name: 'DNV', domains: ['dnv.com'] },
  { slug: 'accenture', name: 'Accenture', domains: ['accenture.com'] },
  { slug: 'deloitte', name: 'Deloitte', domains: ['deloitte.com'] },
  { slug: 'wipro', name: 'Wipro', domains: ['wipro.com'] },
  { slug: 'cognizant', name: 'Cognizant', domains: ['cognizant.com'] },
  { slug: 'capgemini', name: 'Capgemini', domains: ['capgemini.com'] },
  { slug: 'sap', name: 'SAP', domains: ['sap.com'] },
  { slug: 'intel', name: 'Intel', domains: ['intel.com'] },
  { slug: 'samsung', name: 'Samsung', domains: ['samsung.com'] },
  { slug: 'razorpay', name: 'Razorpay', domains: ['razorpay.com'] },
  { slug: 'swiggy', name: 'Swiggy', domains: ['swiggy.in'] },
  { slug: 'zomato', name: 'Zomato', domains: ['zomato.com'] },
  { slug: 'phonepe', name: 'PhonePe', domains: ['phonepe.com'] },
  { slug: 'paytm', name: 'Paytm', domains: ['paytm.com'] },
  { slug: 'morgan-stanley', name: 'Morgan Stanley', domains: ['morganstanley.com'] },
  { slug: 'visa', name: 'Visa', domains: ['visa.com'] },
  { slug: 'mastercard', name: 'Mastercard', domains: ['mastercard.com'] },
  { slug: 'micro1', name: 'micro1', domains: ['micro1.ai'], aliases: ['micro1 ai'] },
  { slug: 'mercor', name: 'Mercor', domains: ['mercor.com'] },
  { slug: 'linkedin', name: 'LinkedIn', domains: ['linkedin.com'] },
];

const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'yahoo.co.in', 'ymail.com', 'rocketmail.com',
  'outlook.com', 'outlook.in', 'hotmail.com', 'live.com', 'live.in', 'msn.com', 'icloud.com', 'me.com', 'mac.com',
  'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'zoho.com', 'zohomail.com', 'zohomail.in', 'rediffmail.com',
  'gmx.com', 'gmx.net', 'mail.com', 'yandex.com', 'yandex.ru', 'tutanota.com', 'tuta.com', 'fastmail.com', 'hey.com',
  'duck.com', 'mailinator.com', 'guerrillamail.com', '10minutemail.com', 'temp-mail.org', 'tempmail.com',
  'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com', 'dispostable.com', 'maildrop.cc', 'moakt.com',
]);

const CAMPUS_DOMAIN = /(^|\.)(edu|ac)(\.[a-z]{2,3})?$/;

export const compact = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

export const slugify = (/** @type {string} */ s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const BY_KEY = new Map();
for (const c of COMPANIES) {
  for (const key of [c.name, c.slug, ...(c.aliases ?? [])]) BY_KEY.set(compact(key), c);
}

/**
 * Resolve a company name as written by a person to a stable slug and name.
 * @param {string} raw
 */
export function resolveCompany(raw) {
  const name = raw.replace(/\s+/g, ' ').trim().slice(0, 80);
  const known = BY_KEY.get(compact(name));
  if (known) return { slug: known.slug, name: known.name, known: true };
  return { slug: slugify(name) || 'unknown', name, known: false };
}

/** True when `host` is the company's own domain or a subdomain of it. */
export function hostBelongsTo(/** @type {string} */ host, /** @type {string} */ slug) {
  const company = COMPANIES.find((c) => c.slug === slug);
  if (!company) return false;
  const owned = slug === 'amazon' ? [...company.domains, 'amazon.jobs', 'atoz.amazon'] : company.domains;
  return owned.some((d) => host === d || host.endsWith(`.${d}`));
}

/**
 * Decide what an email address proves about where its owner works.
 * `known` domains are trusted at once. Any other corporate-looking domain
 * must be approved by an admin before the person is listed publicly.
 * @param {string} email
 * @returns {{kind: 'known', domain: string, slug: string, name: string} | {kind: 'unknown', domain: string} | {kind: 'personal' | 'campus', domain: string}}
 */
export function classifyWorkEmail(email) {
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  if (FREE_MAIL.has(domain)) return { kind: 'personal', domain };
  if (CAMPUS_DOMAIN.test(domain)) return { kind: 'campus', domain };
  for (const c of COMPANIES) {
    if (c.domains.some((d) => domain === d || domain.endsWith(`.${d}`))) {
      return { kind: 'known', domain, slug: c.slug, name: c.name };
    }
  }
  return { kind: 'unknown', domain };
}
