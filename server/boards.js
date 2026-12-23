// Roles straight from employers. Many companies run their careers page on
// Greenhouse, Lever, Ashby or SmartRecruiters, which publish the open roles of
// each customer through a public, documented API made for other sites to read.
// No key or login is needed. A role that leaves the company's list leaves ours.
import { resolveCompany } from './companies.js';
import { mapLimit } from './links.js';
import { decodeEntities, kindOf } from './posts.js';

const EVERY_MINUTES = 15;
const PER_ROUND = 30;
const DETAILS_PER_ROUND = 25;
const KEEP_HOURS = 48; // how long a list is trusted when its company cannot be read
export const MAX_AGE_DAYS = 90; // longer than for posts, because the company still lists it

/**
 * System, the company's name there, its name, and its website (for the logo).
 * To add a company, open its careers page: the address of a role shows the system and the name.
 */
const LIST = `
greenhouse rubrik Rubrik rubrik.com
greenhouse enterpret Enterpret enterpret.com
greenhouse inmobi InMobi inmobi.com
greenhouse towerresearchcapital Tower_Research_Capital tower-research.com
greenhouse point72 Point72 point72.com
greenhouse sigmoid Sigmoid sigmoid.com
greenhouse newrelic New_Relic newrelic.com
greenhouse celonis Celonis celonis.com
greenhouse druva Druva druva.com
greenhouse stripe Stripe stripe.com
greenhouse elastic Elastic elastic.co
greenhouse databricks Databricks databricks.com
greenhouse airbnb Airbnb airbnb.com
greenhouse razorpaysoftwareprivatelimited Razorpay razorpay.com
greenhouse mongodb MongoDB mongodb.com
greenhouse twilio Twilio twilio.com
greenhouse samsara Samsara samsara.com
greenhouse groww Groww groww.in
greenhouse gitlab GitLab gitlab.com
greenhouse zscaler Zscaler zscaler.com
greenhouse okta Okta okta.com
greenhouse observeai Observe.AI observe.ai
greenhouse sumologic Sumo_Logic sumologic.com
greenhouse toast Toast toasttab.com
greenhouse gravitonresearchcapital Graviton_Research_Capital gravitontrading.com
greenhouse roku Roku roku.com
greenhouse fivetran Fivetran fivetran.com
greenhouse alphagrepsecurities AlphaGrep alpha-grep.com
greenhouse worldquant WorldQuant worldquant.com
greenhouse imc IMC_Trading imc.com
greenhouse harnessinc Harness harness.io
greenhouse purestorage Pure_Storage purestorage.com
greenhouse gleanwork Glean glean.com
greenhouse hackerrank HackerRank hackerrank.com
greenhouse netskope Netskope netskope.com
greenhouse commvault Commvault commvault.com
greenhouse yugabyte Yugabyte yugabyte.com
greenhouse zenoti Zenoti zenoti.com
greenhouse truecaller Truecaller truecaller.com
greenhouse datadog Datadog datadoghq.com
greenhouse fastly Fastly fastly.com
greenhouse pubmatic PubMatic pubmatic.com
greenhouse turing Turing turing.com
greenhouse tripactions Navan navan.com
greenhouse aqr AQR aqr.com
greenhouse flexport Flexport flexport.com
greenhouse zuora Zuora zuora.com
greenhouse bitgo BitGo bitgo.com
greenhouse chargepoint ChargePoint chargepoint.com
greenhouse cloudflare Cloudflare cloudflare.com
lever paytm Paytm paytm.com
lever cred CRED cred.club
lever fampay FamPay fampay.in
lever hevodata Hevo_Data hevodata.com
lever zeta Zeta zeta.tech
lever jumpcloud JumpCloud jumpcloud.com
lever coupa Coupa coupa.com
lever saviynt Saviynt saviynt.com
lever mindtickle Mindtickle mindtickle.com
lever pocketfm Pocket_FM pocketfm.com
lever nium Nium nium.com
lever gohighlevel HighLevel gohighlevel.com
lever meesho Meesho meesho.com
ashby sarvam Sarvam_AI sarvam.ai
ashby atlan Atlan atlan.com
ashby smallest Smallest.ai smallest.ai
ashby plane Plane plane.so
ashby lyzr Lyzr lyzr.ai
ashby hackerone HackerOne hackerone.com
ashby snowflake Snowflake snowflake.com
ashby clueso Clueso clueso.io
smartrecruiters Swiggy Swiggy swiggy.com
smartrecruiters Freshworks Freshworks freshworks.com
smartrecruiters BoschGroup Bosch bosch.com
smartrecruiters NielsenIQ NielsenIQ nielseniq.com
smartrecruiters Nagarro1 Nagarro nagarro.com
smartrecruiters LinkedIn3 LinkedIn linkedin.com
smartrecruiters Experian Experian experian.com
smartrecruiters Wise Wise wise.com
smartrecruiters Ubisoft2 Ubisoft ubisoft.com
smartrecruiters WesternDigital Western_Digital westerndigital.com
smartrecruiters Grab Grab grab.com
smartrecruiters AbbVie AbbVie abbvie.com
smartrecruiters Wabtec Wabtec wabteccorp.com
smartrecruiters Endava Endava endava.com
smartrecruiters Sutherland Sutherland sutherlandglobal.com
smartrecruiters HitachiSolutions Hitachi_Solutions hitachi-solutions.com
smartrecruiters Continental Continental continental.com
smartrecruiters Eurofins Eurofins eurofins.com
smartrecruiters Intuitive Intuitive intuitive.com
smartrecruiters SGS SGS sgs.com
smartrecruiters Ixigo ixigo ixigo.com
greenhouse squarepointcapital Squarepoint_Capital squarepoint-capital.com
greenhouse quberesearchandtechnologies Qube_Research_&_Technologies qube-rt.com
greenhouse jumptrading Jump_Trading jumptrading.com
greenhouse payoneer Payoneer payoneer.com
greenhouse glance Glance glance.com
greenhouse agoda Agoda agoda.com
lever dozee Dozee dozee.health
ashby cynlr CynLr cynlr.com
ashby signoz SigNoz signoz.io
ashby spotdraft SpotDraft spotdraft.com`;

export const BOARDS = LIST.trim().split('\n').map((line) => {
  const [system, token, name, site] = line.split(' ');
  return { key: `${system}/${token}`, system, token, name: name.replace(/_/g, ' '), site };
});
/** The website of a company in the list above, checked by hand. @type {Map<string, string>} */
export const SITES = new Map(BOARDS.map((b) => [resolveCompany(b.name).slug, b.site]));

/** @typedef {typeof BOARDS[number]} Board */
/** @typedef {{id: string, title: string, places: string[], country?: string, remote: boolean, url: string, postedAt: string, deadline?: string | null, text?: string}} Posting */
/** @typedef {{id: string, title: string, location: string | null, remote: boolean, url: string, postedAt: string, deadline: string | null, batches: number[], eligibility: string | null}} Kept */
/** What is stored for each company: the roles that suit students, and the ids already looked at. @typedef {{jobs: Kept[], no: string[]}} Copy */

const CITY = /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|gurugram|gurgaon|noida|chennai|delhi|kolkata|ahmedabad|jaipur|kochi|coimbatore|indore|thiruvananthapuram|trivandrum|chandigarh|mohali|vadodara|nagpur|bhubaneswar|visakhapatnam)\b/i;
const INTERN = /\b(intern|interns|internship|apprentice|apprenticeship|industrial trainee|co-?op)\b/i;
const STARTER = /\b(trainee|new grad(uate)?s?|graduate|freshers?|campus|university|early[- ]career|entry[- ]level|junior|jr|sde[ -]?(1|i)|(engineer|developer|analyst|scientist),? (1|i))\b/i;
const SENIOR = /\b(senior|sr|staff|principal|lead|leader|manager|director|head|vp|vice president|architect|chief|expert|partner|ii|iii|iv|v|l[3-9]|[2-9])\b/i;
const HIRES_OTHERS = /\b(recruiter|recruiting|recruitment|talent|university relations|programs?)\b/i;

export const plain = (/** @type {string} */ html) =>
  decodeEntities(decodeEntities(html).replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')).normalize('NFKC').replace(/[ \t]+/g, ' ');

/** The lowest number of years of experience a description asks for, or null. */
export function yearsAsked(/** @type {string} */ text) {
  const found = [...text.matchAll(/(?<![\d.])(\d{1,2})(?:\.\d)?\s*\+?\s*(?:(?:-|–|—|to)\s*\d{1,2}(?:\.\d)?\s*\+?\s*)?(?:years?|yrs?)\b(?![’']? (?:old|ago|in a row|anniversary))/gi)]
    .filter((m) => /experience|expertise|hands[- ]on|working|industry|background|proven|professional/i.test(text.slice(Math.max(0, m.index - 60), m.index + 110)))
    .map((m) => +m[1]);
  return found.length ? Math.min(...found) : null;
}

/** Graduation years a description names, with the sentence that says so. */
export function batchesAsked(/** @type {string} */ text) {
  for (const raw of text.split(/\n|(?<=[a-z)]\.)\s/)) {
    const s = raw.trim();
    if (!/\b(graduat\w+|batch(es)?|class of|pass(ing|ed)?[- ]?out)\b/i.test(s)) continue;
    const years = [...new Set([...s.matchAll(/\b(20[2-3]\d)\b/g)].map((m) => +m[1]))].sort();
    if (years.length && years.length <= 6) return { years, line: s.replace(/^[\W_]+/, '').slice(0, 140) };
  }
  return { years: [], line: null };
}

/** Whether a student or a fresh graduate can apply. `text` is the description. */
export function suitsStudents(/** @type {string} */ title, /** @type {string} */ text) {
  if (INTERN.test(title)) return true;
  if (SENIOR.test(title) || HIRES_OTHERS.test(title)) return false;
  const years = yearsAsked(text);
  if (STARTER.test(title)) return years === null || years <= 1;
  return years === 0 || (years === null && /\b(freshers?|fresh graduates?)\b/i.test(text));
}

const get = async (/** @type {string} */ url, /** @type {typeof fetch} */ fetcher) => {
  const res = await fetcher(url, { headers: { accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`answered ${res.status}`);
  return /** @type {any} */ (await res.json());
};
const date = (/** @type {unknown} */ v) => { const d = new Date(/** @type {string} */ (v)); return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(); };

/** @type {Record<string, {list: (token: string, f: typeof fetch) => Promise<Posting[]>, text: (token: string, id: string, f: typeof fetch) => Promise<string>}>} */
export const SYSTEMS = {
  greenhouse: {
    list: async (token, f) => (await get(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`, f)).jobs.map((/** @type {any} */ j) => ({
      id: String(j.id), title: j.title, places: String(j.location?.name ?? '').split(/;|\|| \/ |•/), remote: /remote/i.test(j.location?.name ?? ''), url: j.absolute_url, postedAt: date(j.first_published ?? j.updated_at), deadline: j.application_deadline ? date(j.application_deadline) : null,
    })),
    text: async (token, id, f) => (await get(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs/${id}`, f)).content ?? '',
  },
  lever: {
    list: async (token, f) => (await get(`https://api.lever.co/v0/postings/${token}?mode=json`, f)).map((/** @type {any} */ j) => ({
      id: j.id, title: j.text, places: j.categories?.allLocations ?? [j.categories?.location ?? ''], country: j.country, remote: j.workplaceType === 'remote', url: j.hostedUrl, postedAt: date(j.createdAt),
      text: [j.descriptionPlain, ...(j.lists ?? []).map((/** @type {any} */ l) => `${l.text}\n${l.content}`), j.additionalPlain].join('\n'),
    })),
    text: async () => '',
  },
  ashby: {
    list: async (token, f) => (await get(`https://api.ashbyhq.com/posting-api/job-board/${token}`, f)).jobs.filter((/** @type {any} */ j) => j.isListed !== false).map((/** @type {any} */ j) => ({
      id: j.id, title: j.title, places: [j.location, ...(j.secondaryLocations ?? []).map((/** @type {any} */ l) => l.location)], country: j.address?.postalAddress?.addressCountry, remote: Boolean(j.isRemote), url: j.jobUrl, postedAt: date(j.publishedAt), text: j.descriptionPlain ?? '',
    })),
    text: async () => '',
  },
  smartrecruiters: {
    list: async (token, f) => {
      const out = [];
      for (let at = 0; at < 400; at += 100) {
        const page = await get(`https://api.smartrecruiters.com/v1/companies/${token}/postings?country=in&limit=100&offset=${at}`, f);
        out.push(...page.content);
        if (at + 100 >= page.totalFound) break;
      }
      return out.map((/** @type {any} */ j) => ({ id: j.id, title: j.name, places: [j.location?.city ?? 'India'], country: 'IN', remote: Boolean(j.location?.remote), url: `https://jobs.smartrecruiters.com/${token}/${j.id}`, postedAt: date(j.releasedDate) }));
    },
    text: async (token, id, f) => Object.values((await get(`https://api.smartrecruiters.com/v1/companies/${token}/postings/${id}`, f)).jobAd?.sections ?? {}).map((/** @type {any} */ s) => s?.text ?? '').join('\n'),
  },
};

const inIndia = (/** @type {Posting} */ p) => /^(in|ind|india)$/i.test(p.country ?? '') || p.places.some((x) => CITY.test(x ?? ''));

/** The Indian cities of a role, in a short form. */
function placesOf(/** @type {Posting} */ p) {
  const inside = p.places.filter((x) => x && (CITY.test(x) || p.places.length === 1));
  const names = [...new Set(inside.map((x) => x.split(',').map((s) => s.trim()).find((s) => s && !/^(india|in|remote|hybrid|on-?site)$/i.test(s)) ?? 'India').map((s) => s.replace(/^(?:in|india|remote)\s*[-–:]\s*/i, '').replace(/\s*[-(]?\s*\bindia\b\)?$/i, '').replace(/^Bangalore\b.*$/i, 'Bengaluru').replace(/^Gurgaon$/i, 'Gurugram') || 'India'))];
  return names.slice(0, 4).join(', ').slice(0, 90) || 'India';
}

/**
 * Reads one company's list. Descriptions are read once for each new role.
 * @param {Board} board @param {Copy | null} last @param {typeof fetch} fetcher @returns {Promise<Copy>}
 */
export async function readBoard(board, last, fetcher) {
  const system = SYSTEMS[board.system];
  const all = (await system.list(board.token, fetcher)).filter((p) => p.title && /^https:\/\//.test(p.url) && inIndia(p));
  const had = new Map((last?.jobs ?? []).map((j) => [j.id, j]));
  const refused = new Set(last?.no ?? []);
  /** @type {Kept[]} */
  const jobs = [];
  /** @type {string[]} */
  const no = [];
  const fresh = [];
  for (const p of all) {
    const old = had.get(p.id);
    // Same role as before: take over a changed title, city or date.
    if (old && old.title === p.title.trim()) jobs.push({ ...old, location: placesOf(p), url: p.url, deadline: p.deadline ?? null });
    else if (!INTERN.test(p.title) && (SENIOR.test(p.title) || HIRES_OTHERS.test(p.title))) continue;
    else if (refused.has(p.id)) no.push(p.id);
    else fresh.push(p);
  }
  // Likely ones first; whatever is left waits for the next round.
  fresh.sort((a, b) => Number(INTERN.test(b.title) || STARTER.test(b.title)) - Number(INTERN.test(a.title) || STARTER.test(a.title)) || b.postedAt.localeCompare(a.postedAt));
  await mapLimit(fresh.slice(0, fresh[0]?.text === undefined ? DETAILS_PER_ROUND : fresh.length), 4, async (p) => {
    let text;
    try { text = plain(p.text ?? (await system.text(board.token, p.id, fetcher))); } catch { return; } // tried again next round
    if (!suitsStudents(p.title, text)) { no.push(p.id); return; }
    const asked = batchesAsked(`${p.title}\n${text}`);
    jobs.push({ id: p.id, title: p.title.replace(/\s+/g, ' ').trim(), location: placesOf(p), remote: p.remote, url: p.url, postedAt: p.postedAt, deadline: p.deadline ?? null, batches: asked.years, eligibility: asked.line });
  });
  return { jobs, no };
}

/**
 * Reads the companies whose turn it is. Several servers may call this at once:
 * each company is claimed in the database first, so it is read by one of them.
 * @param {import('./db.js').Tx} db @param {typeof fetch} [fetcher] @param {Board[]} [boards]
 */
export async function refreshBoards(db, fetcher = fetch, boards = BOARDS) {
  const keys = boards.map((b) => b.key);
  await db.query('insert into boards (key) select unnest($1::text[]) on conflict do nothing', [keys]);
  const { rows } = await db.query(
    `with turn as (
       select key from boards where key = any($1::text[]) and tried_at < now() - make_interval(mins => $2)
        order by tried_at limit ${PER_ROUND} for update skip locked)
     update boards b set tried_at = now() from turn where b.key = turn.key returning b.key, b.body`, [keys, EVERY_MINUTES]);
  const byKey = new Map(boards.map((b) => [b.key, b]));
  let read = 0;
  await mapLimit(rows, 10, async (row) => {
    try {
      const body = await readBoard(/** @type {Board} */ (byKey.get(row.key)), row.body, fetcher);
      await db.query('update boards set body = $2, read_at = now() where key = $1', [row.key, JSON.stringify(body)]);
      read += 1;
    } catch (err) {
      console.error('board not read:', row.key, err instanceof Error ? err.message : 'unknown');
    }
  });
  return { due: rows.length, read };
}

/**
 * The stored roles, in the shape the feed uses.
 * @param {import('./db.js').Tx} db @param {Board[]} [boards]
 * @returns {Promise<(import('./posts.js').Job & {listed: true})[]>}
 */
export async function boardJobs(db, boards = BOARDS) {
  const { rows } = await db.query('select key, body from boards where body is not null and read_at > now() - make_interval(hours => $1)', [KEEP_HOURS]);
  const byKey = new Map(boards.map((b) => [b.key, b]));
  return rows.flatMap(({ key, body }) => {
    const board = byKey.get(key);
    if (!board) return [];
    const company = resolveCompany(board.name);
    return /** @type {Copy} */ (body).jobs.map((j) => ({
      id: `${key}-${j.id}`, title: j.title.slice(0, 140), company: company.name, companySlug: company.slug,
      kind: INTERN.test(j.title) ? /** @type {const} */ ('internship') : kindOf(j.title, '', false),
      batches: j.batches, openToAll: false, eligibility: j.eligibility, pay: null, payMonthly: null, rewards: null,
      location: j.location, remote: j.remote, duration: null, deadline: j.deadline, closingSoon: false,
      applyUrl: j.url, applyHost: new URL(j.url).hostname.replace(/^www\./, ''), official: true,
      postedAt: j.postedAt, firstPostedAt: j.postedAt, channel: '', postUrl: '', listed: /** @type {const} */ (true),
    }));
  });
}
