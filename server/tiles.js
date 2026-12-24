// Logos kept with the site, one square tile per company. Each came from the
// company's own website or a public logo library and was checked by eye.
// To add one, put the file in public/logos/c and its name here.
const SVG = `accenture agoda amazon american-express cisco deloitte electronic-arts flipkart ge-vernova google harman ibm infosys intel linkedin microsoft nudge nvidia oracle paytm qualcomm red-hat salesforce sap tcs thales visa`;
const WEBP = `abb adobe apna apple atlassian bank-of-america barclays booking-com capgemini clo-virtual-fashion cloudflare coaldev cognizant convin-ai cyntexa dnv domyn dozee drdo elip-ai enterpret fampay franklin-templeton geeksforgeeks github goldman-sachs heizen hpe intuit iqvia jpmorgan-chase juspay kodo mastercard mathworks matrice-ai mercor meta micro1 morgan-stanley nasdaq natwest-group naukri nike paypal phonepe postman pwc razorpay rubrik samsung servicenow siemens stripe swiggy temple uber unstop volvo walmart-global-tech weekday wells-fargo wipro zebra-technologies zomato`;

/** @type {Map<string, string>} */
const TILES = new Map([...SVG.split(' ').map((s) => [s, 'svg']), ...WEBP.split(' ').map((s) => [s, 'webp'])].map(([s, type]) => [s, `/logos/c/${s}.${type}`]));
// Names that posts write differently.
const SAME = new Map([['weekdayworks', 'weekday'], ['bank-of-america-corporation', 'bank-of-america'], ['clo', 'clo-virtual-fashion'], ['convin', 'convin-ai'], ['matrice', 'matrice-ai'], ['ea-sports', 'electronic-arts'], ['natwest', 'natwest-group'], ['cloudfare', 'cloudflare'], ['hewlett-packard-enterprise', 'hpe'], ['amex', 'american-express'], ['volvo-group', 'volvo']]);

/** @param {string | null | undefined} slug @returns {string | null} */
export function tileFor(slug) {
  if (!slug) return null;
  return TILES.get(SAME.get(slug) ?? slug) ?? (slug.startsWith('drdo-') ? TILES.get('drdo') ?? null : null);
}
