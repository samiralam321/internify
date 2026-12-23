// Logos kept with the site, one square tile per company. Each came from the
// company's own website or a public logo library and was checked by eye.
// To add one, put the file in public/logos/c and its name here.
const SVG = `accenture agoda amazon cisco deloitte electronic-arts flipkart google harman ibm infosys intel linkedin microsoft nudge nvidia oracle paytm qualcomm salesforce sap tcs thales visa`;
const WEBP = `adobe apple atlassian bank-of-america booking-com capgemini clo-virtual-fashion coaldev cognizant convin-ai dnv domyn drdo franklin-templeton github goldman-sachs intuit iqvia jpmorgan-chase kodo mastercard mathworks matrice-ai mercor meta micro1 morgan-stanley naukri paypal phonepe postman razorpay samsung servicenow siemens swiggy temple uber unstop walmart-global-tech weekday wipro zebra-technologies zomato`;

/** @type {Map<string, string>} */
const TILES = new Map([...SVG.split(' ').map((s) => [s, 'svg']), ...WEBP.split(' ').map((s) => [s, 'webp'])].map(([s, type]) => [s, `/logos/c/${s}.${type}`]));
// Names that posts write differently.
const SAME = new Map([['weekdayworks', 'weekday'], ['bank-of-america-corporation', 'bank-of-america'], ['clo', 'clo-virtual-fashion'], ['convin', 'convin-ai'], ['matrice', 'matrice-ai'], ['ea-sports', 'electronic-arts']]);

/** @param {string | null | undefined} slug @returns {string | null} */
export function tileFor(slug) {
  if (!slug) return null;
  return TILES.get(SAME.get(slug) ?? slug) ?? (slug.startsWith('drdo-') ? TILES.get('drdo') ?? null : null);
}
