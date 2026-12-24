// "Am I a good fit?": compares a resume with a job by fixed rules. It costs nothing to run.
// The server uses `readJob` on the job page. `compare` runs on the student's device, so the
// resume never leaves it. No lookbehind in the patterns: older iPhones cannot read it.

/** @typedef {'code' | 'build' | 'data' | 'cloud' | 'theory' | 'ml' | 'office' | 'design' | 'business' | 'hardware'} Group */
/** @typedef {{name: string, group: Group, find: RegExp, near?: string, gives: string[], line?: RegExp}} Skill */
/** `level` 2: required. 1: part of the work. 0: nice to have. @typedef {{any: string[], level: 0 | 1 | 2}} Need */
/** @typedef {{needs: Need[], cgpa: number | null, years: number | null, batches: number[], phd: boolean, master: boolean}} Job */
/** @typedef {{verdict: 'strong' | 'possible' | 'stretch' | 'unclear', summary: string, warnings: string[], matches: {need: string, quote: string}[], gaps: {need: string, must: boolean, step: string}[], tips: string[]}} Fit */

const CODE_LINE = /\b(?:java|python|c\+\+|c#|golang|rust|scala|kotlin|javascript|typescript|matlab|programming|coding|embedded|languages?)\b|c\+\+|c#/i;
/** @type {Skill[]} */
const SKILLS = [];
/** Words are matched whole. `find` ignores case unless `exact`. @param {Group} group @param {string} near @param {[string, string, string?, {exact?: boolean, line?: RegExp}?][]} rows */
const add = (group, near, rows) => rows.forEach(([name, find, gives = '', o = {}]) => SKILLS.push({
  name, group, near: near || undefined, gives: gives ? gives.split(',') : [], line: o.line,
  find: new RegExp(`(^|[^A-Za-z0-9_+#])(?:${find})(?![A-Za-z0-9_+#])`, o.exact ? 'g' : 'gi'),
}));

add('code', 'language', [
  ['Java', 'java(?! ?script)'], ['Python', 'python'], ['C++', 'c\\+\\+|cpp|c ?/ ?c\\+\\+'], ['C#', 'c#|c sharp'],
  ['C', 'C(?= ?(?:[,/;.)&]|or\\b|and\\b|programming|language|$))', '', { exact: true, line: CODE_LINE }],
  ['Go', 'Golang|GoLang|golang|GO(?=[,/)])|Go(?= ?(?:[,/;.)&|]|or\\b|and\\b|used|with|programming|language|services?|microservices?|$))', '', { exact: true }],
  ['Rust', 'Rust', '', { exact: true }], ['Scala', 'scala'], ['Ruby', 'ruby(?: on rails)?'], ['PHP', 'php|laravel'], ['Perl', 'perl'],
  ['MATLAB', 'matlab|simulink'], ['Shell scripting', '(?:shell|bash)(?: ?/ ?bash)?(?: scripts?| scripting)|bash'],
  ['R', 'R(?= ?(?:[,/;.)&]|or\\b|and\\b|programming|studio|$))', '', { exact: true, line: /python|sql|\bsas\b|statistic|programming|tableau/i }],
]);
add('code', 'web language', [['JavaScript', 'javascript|java script|ecmascript|es6|JS(?=[,/;. )])'], ['TypeScript', 'typescript', 'JavaScript'], ['HTML and CSS', 'html ?5?(?: ?[,/&] ?| and )?(?:css ?3?)?|css ?3?|tailwind(?: ?css)?|bootstrap|sass']]);
add('code', 'mobile language', [['Kotlin', 'kotlin(?: multiplatform)?'], ['Swift', 'Swift(?:UI)?', 'iOS', { exact: true }], ['Dart', 'Dart', '', { exact: true }]]);
add('build', 'screen framework', [['React', 'react(?:\\.?js)?(?! ?native)', 'JavaScript'], ['Next.js', 'next\\.?js', 'React,JavaScript'], ['Angular', 'angular(?:js)?', 'JavaScript,TypeScript'], ['Vue', 'vue(?:\\.?js)?', 'JavaScript'], ['Redux', 'redux', 'React,JavaScript']]);
add('build', 'server framework', [
  ['Node.js', 'node(?:\\.? ?js)|nestjs', 'JavaScript,Backend development'], ['Express', 'express\\.? ?js|Express(?=[,/)])', 'Node.js,JavaScript,Backend development'], ['Spring Boot', 'spring ?boot|spring framework|Spring(?= ?[,/)])', 'Java,Backend development'],
  ['Django', 'django', 'Python,Backend development'], ['Flask', 'flask', 'Python,Backend development'], ['FastAPI', 'fast ?api', 'Python,Backend development,REST APIs'], ['.NET', '(?:asp)?\\.net(?: core)?', 'C#,Backend development'],
]);
add('build', 'mobile', [['Android', 'android(?: studio)?(?: apps?| development)?|jetpack compose'], ['iOS', 'ios(?: apps?| development)?'], ['React Native', 'react[ -]?native', 'React,JavaScript'], ['Flutter', 'flutter', 'Dart']]);
add('build', '', [
  ['REST APIs', '(?:rest(?:ful)?|web|backend|scalable)[ -]?(?:api|service)s?|api (?:design|development|integrations?)|(?:build|develop|design|integrate|create)(?:ing|ed)? (?:and \\w+ )?apis'], ['GraphQL', 'graphql'], ['Microservices', 'micro-?services?(?: architecture)?'],
  ['Backend development', 'back-?end (?:development|developer|engineer(?:ing)?|systems?|services?|frameworks?|technologies)'], ['Frontend development', 'front-?end (?:development|developer|engineer(?:ing)?|frameworks?|technologies)|web development'],
  ['Git', 'git(?:hub|lab)?(?!\\.com|\\.io| ?(?:actions|copilot))|version control'], ['Testing', '(?:unit|integration|automated?|automation|software|manual|functional|regression|api) test(?:s|ing)|test (?:automation|cases?|plans?)|selenium|junit|pytest|cypress|playwright|postman|quality assurance'],
]);
add('data', 'database', [['PostgreSQL', 'postgres(?:ql)?', 'SQL,Databases'], ['MySQL', 'mysql', 'SQL,Databases'], ['SQL Server', 'sql server|mssql|t-sql', 'SQL,Databases'], ['Oracle Database', 'oracle (?:db|database|sql)|pl/?sql', 'SQL,Databases'], ['MongoDB', 'mongo ?db', 'NoSQL,Databases'], ['Redis', 'redis', 'Databases'], ['DynamoDB', 'dynamo ?db', 'NoSQL,Databases'], ['Cassandra', 'cassandra', 'NoSQL,Databases'], ['Firebase', 'firebase|firestore', 'NoSQL,Databases']]);
add('data', '', [['SQL', '(?:my)?sql(?: queries| scripting)?', 'Databases'], ['NoSQL', 'no-?sql', 'Databases'], ['Databases', 'databases?(?: management systems?| design| concepts)?|dbms|rdbms|data ?model(?:l)?ing']]);
add('data', 'big data tool', [['Spark', '(?:apache |py)spark|Spark(?=[,/;.) ])', '', { line: /hadoop|kafka|data|python|sql|scala|apache/i }], ['Hadoop', 'hadoop|hive|hdfs'], ['Kafka', 'kafka|rabbitmq'], ['Airflow', 'airflow'], ['Snowflake', 'snowflake|bigquery|redshift|databricks|data warehous(?:e|ing)', 'SQL'], ['Data pipelines', 'etl|elt|data (?:pipelines?|engineering)']]);
add('data', 'reporting tool', [['Power BI', 'power ?bi|power query|dax', 'Data visualisation'], ['Tableau', 'tableau', 'Data visualisation'], ['Looker', 'looker(?: studio)?|google data studio|qlik(?:view|sense)?', 'Data visualisation']]);
add('data', '', [['Data visualisation', 'data vi[sz]uali[sz]ations?|dashboards?|matplotlib|seaborn|d3\\.?js'], ['Data analysis', 'data (?:analysis|analytics)|analy[sz](?:e|ing)(?: and \\w+)? (?:large |complex )?data(?: ?sets?)?|exploratory data analysis|eda|business analytics|pandas|numpy'], ['Statistics', 'statistics|statistical (?:analysis|model(?:l)?ing|methods|techniques)|probability|hypothesis testing|a/b test(?:s|ing)']]);
add('ml', 'machine learning library', [['PyTorch', 'pytorch', 'Deep learning,Machine learning,Python'], ['TensorFlow', 'tensorflow|keras', 'Deep learning,Machine learning,Python'], ['scikit-learn', 'scikit-?learn|sklearn|xgboost', 'Machine learning,Python']]);
add('ml', '', [
  ['Machine learning', 'machine[ -]learning|ml(?= ?(?:[,/;.)&]|models?|algorithms?|engineer(?:ing)?|pipelines?|systems?|and\\b|or\\b|$))|ai/ml|(?:predictive|classification|regression|data science) models?|data science'], ['Deep learning', 'deep[ -]learning|neural networks?|transformers|cnns?|rnns?|lstm', 'Machine learning'],
  ['Computer vision', 'computer vision|opencv|image (?:processing|classification|segmentation)|object detection|yolo', 'Machine learning'], ['NLP', 'nlp|natural language processing|sentiment analysis', 'Machine learning'],
  ['Generative AI', 'gen(?:erative)? ?-?ai|llms?|large language models?|rag|retrieval[ -]augmented generation|lang(?:chain|graph)|prompt engineering|ai agents?|agentic(?: ai| workflows?)?|fine-?tuning|hugging ?face'],
]);
add('cloud', 'cloud service', [['AWS', 'aws|amazon web services|ec2|s3|lambda(?= ?[,/)])', 'Cloud computing'], ['Azure', '(?:microsoft )?azure', 'Cloud computing'], ['Google Cloud', 'gcp|google cloud(?: platform)?', 'Cloud computing']]);
add('cloud', '', [['Cloud computing', 'cloud (?:computing|platforms?|services?|technologies|infrastructure|native|environments?)|cloud-native'], ['Docker', 'docker|containeri[sz](?:ation|ed)|containers', ''], ['Kubernetes', 'kubernetes|k8s|helm', 'Docker'], ['CI/CD', 'ci ?/ ?cd|jenkins|github actions|continuous (?:integration|delivery|deployment)|devops'], ['Terraform', 'terraform|ansible|infrastructure as code'], ['Linux', 'linux|unix|ubuntu'], ['Monitoring', 'grafana|prometheus|observability|splunk|datadog'], ['Cybersecurity', 'cyber ?security|information security|network security|penetration testing|vulnerability assessment|owasp|siem']]);
add('theory', '', [
  ['Data structures and algorithms', 'data[ -]?structures?(?:(?: and| &|,|/) ?algorithms?)?|dsa|algorithms?(?: and data structures| design)|leetcode|codeforces|codechef|competitive programming|hackerrank'],
  ['Object-oriented programming', 'oops?(?= ?(?:[,/;.)&]|concepts?|principles?|and\\b|$))|object[ -]oriented (?:programming|design|concepts?|principles?|analysis)(?! languages?)'], ['System design', 'system design|distributed systems?|(?:software|scalable) (?:architecture|systems? design)|design patterns|low[ -]level design|high[ -]level design'],
  ['Operating systems', 'operating systems?(?: concepts?)?|os concepts?|multi-?threading|concurrency'], ['Computer networks', 'computer networks?|network(?:ing)? (?:protocols?|concepts?|fundamentals|engineering|administration)|networking(?= ?(?:[,/;.)&]|and\\b|$))|tcp ?/ ?ip'],
]);
add('theory', '', [['Agile', 'agile|scrum|jira']]);
add('hardware', '', [['Embedded systems', 'embedded(?: systems?| software| c| linux)?|firmware|micro-?controllers?|rtos|arduino|stm32|raspberry pi|esp32'], ['Verilog', '(?:system ?)?verilog|vhdl|rtl(?: design)?|fpga'], ['VLSI', 'vlsi|asic|physical design|cadence|synopsys|semiconductors?'], ['PCB design', 'pcb(?: design)?|altium|kicad|circuit design|analog design'], ['Robotics', 'robotics|ros ?2?(?= ?[,/;.)])'], ['CAD', 'auto-?cad|solid ?works|catia|ansys|creo|cad(?= ?(?:[,/;.)]|tools?|design|models?))|finite element|computational fluid dynamics|cfd|fea'], ['PLC and automation', 'plc|scada|industrial automation'], ['Testing and commissioning', 'commissioning|site surveys?'], ['Electrical systems', 'electrical (?:systems?|engineering design|drawings?|wiring)|power systems|power electronics']]);
add('office', 'office tool', [['Excel', '(?:ms |microsoft )?excel(?=[ ,/;.)(&]|$)(?! (?:in|at|as|and grow)\\b)|spreadsheets?|google sheets|pivot tables?|v-?lookup|xlookup'], ['PowerPoint', 'power ?point|presentation decks?|google slides'], ['Word', '(?:ms|microsoft) word'], ['Microsoft Office', '(?:ms|microsoft) office(?: suite)?|office 365|microsoft 365', '']]);
add('office', '', [['Power Automate', 'power automate|power apps'], ['SharePoint', 'share ?point'], ['SAP', 'SAP(?: \\w+)?', '', { exact: true }], ['Salesforce', 'salesforce|hubspot|zoho'], ['CRM tools', 'crm(?: tools?| systems?| software)?'], ['Tally', 'tally(?: erp| prime)?'], ['Workday', 'workday|hrms|hris', '', { line: /hrms|hris|erp|payroll|tool|system|hands-on/i }]]);
add('design', 'design tool', [['Figma', 'figma|adobe xd|sketch(?= ?[,/)])', 'UI and UX design'], ['Photoshop', 'photoshop|illustrator|indesign|coreldraw|adobe creative (?:suite|cloud)', 'Graphic design'], ['Canva', 'canva', 'Graphic design'], ['Video editing', 'video editing|premiere pro|after effects|davinci resolve']]);
add('design', '', [['UI and UX design', 'ui ?/ ?ux(?: design)?|ux design|ui design|wirefram(?:es?|ing)|user research|usability testing'], ['Graphic design', 'graphic design']]);
add('business', '', [
  ['Accounting', 'accounting|accounts (?:payable|receivable)|bookkeeping|general ledger|reconciliations?|gst|taxation'], ['Financial modelling', 'financial (?:model(?:l)?ing|analysis|statements?|reporting)|valuations?|equity research|corporate finance|budgeting|forecasting'],
  ['Digital marketing', 'digital marketing|seo|sem|google (?:ads|analytics)|social media(?: marketing| management)?|email marketing|performance marketing|content marketing'], ['Content writing', 'content (?:writing|creation)|copywriting|technical writing|blogs?(?: writing)?'],
  ['Sales', 'sales(?! ?(?:dashboards?|data|forecast\\w*|predict\\w*|analy\\w+|reports?))|business development|lead generation|cold calling'], ['Market research', 'market research|competitor analysis|competitive analysis'], ['Recruitment', 'recruit(?:ment|ing)|talent acquisition|sourcing candidates'],
  ['Customer support', 'customer (?:support|service|success)|client (?:relationship|servicing)'], ['Project management', 'project management|project planning|stakeholder management'], ['Product management', 'product (?:management|roadmaps?|strategy)|prds?|user stories'], ['Operations', 'supply chain|logistics|inventory management|procurement|operations management'], ['Compliance', 'compliance|audits?|risk (?:management|assessment)|kyc|aml'],
]);

const BY_NAME = new Map(SKILLS.map((s) => [s.name, s]));
const get = (/** @type {string} */ name) => /** @type {Skill} */ (BY_NAME.get(name));

/** Every skill named in a line, in order. @param {string} line */
function skillsIn(line) {
  /** @type {{name: string, from: number, to: number}[]} */
  const found = [];
  for (const s of SKILLS) {
    if (s.line && !s.line.test(line)) continue;
    for (const m of line.matchAll(s.find)) found.push({ name: s.name, from: m.index + m[1].length, to: m.index + m[0].length });
  }
  // "SQL Server" is not also "SQL", and "React Native" is not also "React".
  return found.filter((a) => !found.some((b) => b !== a && b.from <= a.from && b.to >= a.to && b.to - b.from > a.to - a.from)).sort((a, b) => a.from - b.from);
}

const tidy = (/** @type {string} */ s) => s.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/[\u00a0\t ]+/g, ' ');

const STOP = /^(?:similar|related|other|recommended|more) (?:jobs|openings|roles|positions)/i;
const NICE = /\b(?:prefer(?:red|ably|ence)?|nice[ -]to[ -]haves?|good[ -]to[ -]haves?|bonus|(?:is|are|be) an? (?:big |huge |definite |added |strong |real )?(?:plus|advantage)|a plus|advantageous|pluses|added advantage|desir(?:ed|able)|not (?:mandatory|required)|optional|ideally|brownie)\b/i;
const MUST = /\b(?:must|required|mandatory|essential|proficien\w+|strong (?:knowledge|understanding|command|foundation|grasp|programming|coding|skills)|hands-on|solid|expertise)\b/i;
/** What a heading says about the lines below it. @param {string} h @returns {'nice' | 'must' | 'work' | 'skip' | null} */
function sectionOf(h) {
  // Teams a person might join, not skills they need.
  if (/skills? exposure|opportunit\w+ to work|areas such as/i.test(h)) return 'skip';
  if (NICE.test(h) || /\bpreferred|stand out|even better/i.test(h)) return 'nice';
  if (/about you|who you are|requirement|qualif|must[ -]have|what (?:do |does )?(?:we|you|you'll|you will|it takes?)\b.*\b(?:look|need|bring|have)|looking for|\bskills?\b|eligib|expertise|minimum|you have|ideal candidate|who can apply|education|experience/i.test(h)) return 'must';
  if (/responsib|what you|about the (?:role|job|position|team|project)|the (?:role|opportunity|job)|your (?:role|impact|work)|day[ -]to[ -]day|duties|job (?:summary|description|overview|purpose)|general summary|role (?:purpose|overview|summary)|you(?:'ll| will)/i.test(h)) return 'work';
  if (/^about\b|\bwhy\b|benefits?|perks|we offer|equal|diversity|culture|life at|our (?:values|story|company|mission)|privacy|disclaimer|accommodation|highlights|who we are|company|how to apply|stipend|compensation|location|department|interview/i.test(h)) return 'skip';
  return null;
}
/** A list of degrees, such as "Data Science and Artificial Intelligence", names no skills. */
const BRANCH = /^(?=.*\b(?:science|technology|mathematics|engineering)\b)(?:(?:computer|data|information|artificial|intelligence|machine|learning|science|technology|mathematics|computing|electronics|electrical|communications?|engineering|ai|ml|and|or)\b|[\s,&/().-])+$/i;
/** A company describing itself, not the job. */
const BLURB = /\b(?:NYSE|NASDAQ)\b|\b(?:is|are) (?:a|an|the|one of the)\b.{0,80}\b(?:company|leaders?|leading|provider|pioneers?)\b|^join us\b|recruitment (?:fraud|scam|agenc)/i;
const ONE_OF = /\b(?:one or more|any(?: one)?(?: of)?|at least one|one of|either|such as|like|e\.?g\.?|for example|similar|equivalent|etc|or (?:an)?other|including)\b/i;

/** "Java or Go, SQL and Docker" is one choice and two more skills. @template {{from: number, to: number}} T @param {T[]} run @param {string} part @returns {T[][]} */
function splitList(run, part) {
  const joins = run.slice(1).map((n, i) => part.slice(run[i].to, n.from));
  const or = joins.findLastIndex((j) => /\bor\b/i.test(j));
  const and = joins.findIndex((j) => /\band\b|&/i.test(j) && !/\bor\b/i.test(j));
  if (or < 0 || and < 0) return [run];
  return and > or ? [run.slice(0, or + 2), ...run.slice(or + 2).map((n) => [n])] : [...run.slice(0, and + 1).map((n) => [n]), run.slice(and + 1)];
}

/**
 * What a job asks for, from the text of its page.
 * @param {string} text @param {string} [title] @returns {Job}
 */
export function readJob(text, title = '') {
  /** @type {Need[]} */
  const found = [];
  /** @type {'nice' | 'must' | 'work' | 'skip'} */
  let section = 'work';
  /** @type {number[]} */
  const years = [];
  /** @type {Set<number>} */
  const batches = new Set();
  let cgpa = null;
  for (const raw of tidy(text).split(/\n+/)) {
    const line = raw.replace(/^[\s*#>•·●▪◦‣○-]+/, '').replace(/[*#]+\s*$/, '').trim();
    if (!line) continue;
    if (STOP.test(line)) break;
    let here = section;
    const lead = line.match(/^([^:]{3,60}):\s*(.*)$/);
    if (lead || (line.length <= 60 && !/[.;,]$/.test(line) && line.split(' ').length <= 9)) {
      const kind = sectionOf(lead ? lead[1] : line);
      // "Skills: Java" names its own line. A heading alone covers the lines after it.
      if (kind) { here = kind; if (!lead?.[2]) section = kind; }
    }
    const grade = line.match(/\b(\d(?:\.\d{1,2})?)\s*(?:\/\s*10\s*)?\+?\s*c?gpa\b/i) ?? line.match(/\bc?gpa\b[^\d\n]{0,30}(\d(?:\.\d{1,2})?)(?![\d%])/i);
    if (grade && Number(grade[1]) >= 5) cgpa ??= Number(grade[1]);
    if (/graduat|batch|pass(?:ed)?[ -]?out|passing out|class of/i.test(line)) for (const [y] of line.matchAll(/\b20[2-3]\d\b/g)) batches.add(Number(y));
    if (here === 'skip' || BLURB.test(line) || BRANCH.test(line)) continue;
    for (const part of line.split(/[;•➢]|\.(?=\s+[A-Z])/)) {
      const span = part.match(/\b(\d{1,2})\s*(?:(?:-|to)\s*\d{1,2}\s*)?\+?\s*(?:years?|yrs?)\b/i);
      if (span && (/experience|\bexp\b/i.test(part) || part.length < 25) && !/\bold\b|founded|over the/i.test(part)) years.push(Number(span[1]));
      const names = skillsIn(part);
      /** @type {typeof names[]} */
      const runs = [];
      for (const n of names) {
        const last = runs.at(-1)?.at(-1);
        // Neighbours in one list: "Java, Python or C++".
        if (last && n.from - last.to <= 14 && /^[\s,/&()|]*(?:and|or|and\/or|&)?[\s,/&()|]*(?:\w+ )?$/i.test(part.slice(last.to, n.from))) /** @type {typeof names} */ (runs.at(-1)).push(n);
        else runs.push([n]);
      }
      /** @type {0 | 1 | 2} */
      const level = NICE.test(part) || here === 'nice' ? 0 : here === 'must' || MUST.test(part) ? 2 : 1;
      for (const run of runs.flatMap((all) => splitList(all, part))) {
        const inside = part.slice(run[0].from, run[run.length - 1].to);
        const around = part.slice(Math.max(0, run[0].from - 45), run[0].from) + part.slice(run[run.length - 1].to, run[run.length - 1].to + 25);
        const any = [...new Set(run.map((n) => n.name))].filter((a) => fits(a, level, title));
        const choice = any.length > 1 && any.every((a) => get(a).group !== 'theory') && (/\bor\b/i.test(inside) || ONE_OF.test(around) || (/\//.test(inside) && !/,/.test(inside)));
        if (choice) found.push({ any, level }); else for (const a of any) found.push({ any: [a], level });
      }
    }
  }
  // Rarely what decides a student's application.
  for (const n of found) if (n.any[0] === 'Agile') n.level = 0;
  /** @type {Map<string, Need>} */
  const merged = new Map();
  for (const n of found) {
    const key = [...n.any].sort().join('|');
    const old = merged.get(key);
    if (!old) merged.set(key, { ...n }); else if (n.level > old.level) old.level = n.level;
  }
  const all = [...merged.values()];
  const needs = all.filter((n) => !all.some((o) => o !== n && (
    // A choice is dropped when one of its members is asked for by name, and the other way round when the name is only mentioned.
    (n.any.length > 1 && o.any.length === 1 && n.any.includes(o.any[0]) && o.level >= n.level)
    || (n.any.length === 1 && o.any.length > 1 && o.any.includes(n.any[0]) && o.level > n.level)
    || (n.any.length > 1 && o.any.length > n.any.length && n.any.every((a) => o.any.includes(a)) && o.level >= n.level)
    // "Databases" says nothing next to "PostgreSQL".
    || (n.any.length === 1 && GENERIC.has(n.any[0]) && o.level >= n.level && o.any.every((a) => get(a).gives.includes(n.any[0]))))));
  return {
    needs: needs.sort((a, b) => b.level - a.level).slice(0, 24),
    cgpa, years: years.length ? Math.min(...years) : null,
    batches: [...batches].sort(), phd: /\bph\.?\s?d\b/i.test(title), master: /\bmust\b[^.\n]*\bmaster'?s\b/i.test(tidy(text)) && !/\bbachelor/i.test(text),
  };
}

/**
 * Makes a long job page fit, by leaving out the least useful lines and not simply the last ones.
 * Requirements stay longest, then what is welcome, then the work. The company's story goes first.
 * @param {string} text @param {number} max
 */
export function essentials(text, max) {
  if (text.length <= max) return text;
  const worth = { must: 0, nice: 1, work: 2, skip: 4 };
  /** @type {keyof typeof worth | null} */
  let section = null;
  const lines = text.split(/\n+/).map((raw) => raw.trim()).filter(Boolean).map((line, at) => {
    const bare = line.replace(/^[\s*#>•·●▪◦‣○-]+/, '').replace(/[*#]+\s*$/, '').trim();
    const lead = bare.match(/^([^:]{3,60}):\s*(.*)$/);
    const kind = lead || (bare.length <= 60 && !/[.;,]$/.test(bare)) ? sectionOf(lead ? lead[1] : bare) : null;
    if (kind && !lead?.[2]) section = kind;
    // Before the first heading most pages describe the company, but some never use headings.
    return { line: line.slice(0, 900), at, rank: BLURB.test(bare) ? 4 : kind ? worth[kind] : section ? worth[section] : 3 };
  });
  let left = max;
  const kept = new Set();
  for (const l of [...lines].sort((a, b) => a.rank - b.rank || a.at - b.at)) {
    if (l.line.length + 1 > left) continue;
    left -= l.line.length + 1;
    kept.add(l.at);
  }
  return lines.filter((l) => kept.has(l.at)).map((l) => l.line).join('\n');
}

/** Words that companies also use about themselves count only when the job's title is about that work. @type {Record<string, RegExp>} */
const ONLY_FOR = {
  Recruitment: /talent|recruit|\bhr\b|human|people|employee/i, Compliance: /legal|complian|audit|risk|financ|account|security|quality|privacy/i,
  Sales: /sales|business|growth|marketing|account|partner|customer/i, 'Customer support': /customer|support|service|client/i, 'Project management': /project|program|product|manager|consult|operations/i,
};
const OFFICE_JOB = /talent|recruit|\bhr\b|human resource|people|employee|legal|sales|marketing|social media|content|financ|account|customer|business development|growth/i;
/** @param {string} name @param {number} level @param {string} title */
function fits(name, level, title) {
  if (title && ONLY_FOR[name]) return ONLY_FOR[name].test(title);
  // An office job whose page mentions technology is usually describing the company.
  return level === 2 || !OFFICE_JOB.test(title) || /engineer|developer|\bsde\b|data|analyst/i.test(title) || !(['code', 'build', 'ml', 'theory', 'hardware', 'cloud'].includes(get(name).group) || name === 'Databases');
}

/** Wide words that add nothing when a tool of that kind is named too. */
const GENERIC = new Set(['Databases', 'NoSQL', 'Cloud computing', 'Machine learning', 'Backend development', 'Data visualisation', 'UI and UX design', 'Graphic design']);

const listed = (/** @type {string[]} */ names, last = 'or') => (names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} ${last} ${names[names.length - 1]}`);
const label = (/** @type {Need} */ n) => (n.any.length > 5 ? `${n.any.slice(0, 4).join(', ')} or similar` : listed(n.any));

/** @type {Record<Group, (x: string) => string>} */
const STEP = {
  code: (x) => `Write one small project in ${x} and add it to your resume.`,
  build: (x) => `Add one small project that ${/^[a-z]/.test(x) ? 'shows' : 'uses'} ${x}.`,
  data: (x) => `Practise ${x} on a free data set and add what you made to your resume.`,
  ml: (x) => `Do one small ${x} project and say what result you got.`,
  cloud: (x) => `Do a free beginner course on ${x}, then use it for one of your projects.`,
  theory: (x) => `Revise ${x}, because interviews often test it. Add the course if you studied it.`,
  office: (x) => `Learn the basics of ${x} with a free course and add something you made with it.`,
  design: (x) => `Make one sample with ${x} and link to it from your resume.`,
  business: (x) => `Add any course, club or project work that shows ${x}.`,
  hardware: (x) => `Add any lab, course or project work that shows ${x}.`,
};
const lower = (/** @type {string} */ name) => (((['theory', 'business'].includes(get(name).group) && /^[A-Z][a-z]/.test(name)) || /^(?:Data|Statis|Testing|Micros\w+s$|Backend|Frontend|Monitoring|Cyber|Cloud|Video|Graphic|Shell|Generative|Machine|Deep|Computer|Embedded|Robotics|Electrical)/.test(name)) ? name[0].toLowerCase() + name.slice(1) : name);

const HEADING = /^(?:(?:technical|key|core|soft|professional|other|relevant) )*(skills?|technologies|tools|languages|education|academics?|projects?|(?:work |professional )?experience|internships?|employment|certifications?|achievements?|awards|activities|positions? of responsibility|coursework|summary|objective|profile|interests|hobbies)(?: ?(?:and|&|\/|,) ?[a-z ]{2,24})?$/i;

/** @param {string} text */
function readResume(text) {
  /** @type {Map<string, {quote: string, shown: boolean}>} */
  const has = new Map();
  let section = '';
  let year = /** @type {number | null} */ (null);
  /** @type {number[]} */
  const grades = [];
  let figures = 0;
  const lines = tidy(text).split(/\n+/).map((l) => l.replace(/^[\s*•·●▪◦‣○-]+/, '').trim()).filter(Boolean);
  lines.forEach((line, i) => {
    // "Skills" covers the lines below it, "Skills: Java" only itself.
    const [lead, ...rest] = line.split(':');
    const head = lead.trim().match(HEADING)?.[1].toLowerCase();
    const alone = head && !rest.join('').trim();
    if (alone) section = head;
    const list = /skill|technolog|tools|language|interest|hobb|coursework/.test(head ?? section) || /^(?:[\w &/]{2,30}):/.test(line) && (line.match(/,/g)?.length ?? 0) >= 2;
    for (const { name, from, to } of alone ? [] : skillsIn(line)) {
      const old = has.get(name);
      if (old && (old.shown || list)) continue;
      const start = line.length <= 120 ? 0 : Math.max(0, line.indexOf(' ', Math.max(0, from - 45)));
      const end = line.length <= 120 ? line.length : (line.indexOf(' ', Math.min(line.length, Math.max(to, start + 100))) + 1 || line.length + 1) - 1;
      has.set(name, { quote: `${start ? '…' : ''}${line.slice(start, end).trim()}${end < line.length ? '…' : ''}`, shown: !list });
    }
    const near = `${lines[i - 1] ?? ''} ${line} ${lines[i + 1] ?? ''}`;
    const school = /\b(?:xii|xth|x|10th|12th|class (?:10|12)|school|cbse|icse|intermediate|hsc|ssc|higher secondary)\b/i;
    if (/graduat|expected|batch|class of/i.test(line) || (/\bb\.? ?tech|\bb\.? ?e\b|bachelor|\bb\.? ?sc|\bb\.? ?com|\bbba\b|\bbca\b|\bmca\b|\bmba\b|\bm\.? ?tech|\bm\.? ?sc|master|dual degree|integrated/i.test(near) && !school.test(line))) {
      if (!/project|intern/.test(section) && !/experience|employment/.test(section)) for (const [y] of line.matchAll(/\b20[2-3]\d\b/g)) year = Math.max(year ?? 0, Number(y));
    }
    const g = school.test(line) ? null : line.match(/\bc?gpa\b[^\d\n]{0,12}(\d{1,2}(?:\.\d{1,2})?)/i) ?? line.match(/(\d(?:\.\d{1,2})?)\s*(?:\/\s*10(?:\.0)?)?\s*c?gpa\b/i);
    if (g && Number(g[1]) >= 4 && Number(g[1]) <= 10) grades.push(Number(g[1]));
    if (/project|experience|intern|employment/.test(section) && /\d+(?:[.,]\d+)*\s*(?:%|\+|x\b|k\b|users?|students?|people|customers?|ms\b|seconds?|hours?|records?|images?|rows|requests?|teams?|members)/i.test(line)) figures += 1;
  });
  const link = text.match(/\bgithub\.com\/[\w-]+/i);
  if (link && !has.has('Git')) has.set('Git', { quote: link[0], shown: true });
  // Knowing PyTorch means knowing Python.
  for (const [name, where] of [...has]) for (const g of get(name).gives) if (!has.has(g)) has.set(g, where);
  return { has, year, cgpa: grades.length ? Math.max(...grades) : null, figures, words: text.split(/\s+/).length };
}

const FILLER = /\b(?:a|an|the|and|or|of|in|with|to|for|any|other|one|another|some|using|use|hands-on|basics?|good|strong|solid|working|practical|knowledge|understanding|familiarity|familiar|experience|exposure|proficien\w+|skills?|abilit\w+|fundamentals?|concepts?|programming|coding|languages?|frameworks?|tools?|development|basic|control|version|similar|equivalent|required)\b/gi;
/** The skills a few words name, and whether they say anything else. @param {string} words */
export function named(words) {
  const found = skillsIn(tidy(words));
  let rest = tidy(words);
  for (const f of [...found].reverse()) rest = `${rest.slice(0, f.from)} ${rest.slice(f.to)}`;
  return { skills: [...new Set(found.map((f) => f.name))], only: found.length > 0 && !/[\p{L}\p{N}]/u.test(rest.replace(FILLER, ' ')) };
}
/** Every skill a resume shows, also those that come with another one. @param {string} resume */
export const skillsOf = (resume) => new Set(readResume(resume).has.keys());
/** What to do about a missing skill, starting from what the student knows. @param {string} name @param {Set<string>} has */
export function stepFor(name, has) {
  const { near, group } = get(name);
  const close = near && [...has].find((k) => get(k).near === near);
  return close ? `You know ${close}, which is close. Learn how ${lower(name)} differs and use it in one project.` : STEP[group](lower(name));
}

/**
 * Compares a resume with what a job asks for.
 * @param {Job} job @param {string} resume @param {number[]} [batches] The years on the role itself, which count more than those in its text. @returns {Fit}
 */
export function compare(job, resume, batches = []) {
  const me = readResume(resume);
  const open = batches.length ? batches : job.batches;
  const weight = [0.5, 1, 2.5];
  const matches = [];
  const gaps = [];
  /** @type {string[]} */
  const unproven = [];
  let got = 0;
  let total = 0;
  let missing = 0;
  const required = job.needs.filter((n) => n.level === 2).length;
  for (const n of job.needs) {
    total += weight[n.level];
    const mine = n.any.filter((a) => me.has.has(a));
    if (mine.length) {
      got += weight[n.level];
      const best = mine.find((a) => me.has.get(a)?.shown) ?? mine[0];
      const at = /** @type {{quote: string, shown: boolean}} */ (me.has.get(best));
      if (!at.shown) unproven.push(best);
      matches.push({ need: n.any.length > 1 ? listed(mine.slice(0, 3), 'and') : label(n), quote: at.quote });
    } else {
      if (n.level === 2) missing += 1;
      const has = new Set(me.has.keys());
      const best = n.any.find((a) => get(a).near && [...has].some((k) => get(k).near === get(a).near)) ?? n.any[0];
      gaps.push({ need: label(n), must: n.level === 2, step: stepFor(best, has) });
    }
  }

  const warnings = [];
  let barred = false;
  if (open.length && me.year && !open.includes(me.year)) { barred = true; warnings.push(`It is open to ${listed(open.map(String), 'and')} graduates, and your resume says ${me.year}.`); }
  if (job.cgpa && me.cgpa && me.cgpa < job.cgpa) { barred = true; warnings.push(`It asks for a CGPA of ${job.cgpa}, and your resume says ${me.cgpa}.`); }
  if (job.phd && !/\bph\.?\s?d\b/i.test(resume)) { barred = true; warnings.push('It is for PhD students.'); }
  if (job.master && !/\bmaster|\bm\.? ?tech|\bm\.? ?sc|\bmca\b|\bmba\b|\bm\.? ?s\b|dual degree|integrated/i.test(resume)) { barred = true; warnings.push("It asks for a Master's degree."); }
  // A role that names coming batches is for students, whatever its page says about years.
  if (job.years && job.years >= 1 && !open.some((y) => y >= new Date().getFullYear())) { barred ||= job.years >= 2; warnings.push(`It asks for ${job.years} or more ${job.years === 1 ? 'year' : 'years'} of experience.`); }

  const tech = job.needs.some((n) => ['code', 'build', 'ml'].includes(get(n.any[0]).group));
  const tips = [];
  if (unproven.length) { const names = [...new Set(unproven)].slice(0, 3); tips.push(`You list ${listed(names.map(lower), 'and')}, but no project or job shows ${names.length > 1 ? 'them' : 'it'}. Say where you used ${names.length > 1 ? 'them' : 'it'}.`); }
  if (open.length && !me.year) tips.push('Add your graduation year. This job is only for some batches, and we could not find yours.');
  if (job.cgpa && !me.cgpa) tips.push(`Add your CGPA. This job asks for ${job.cgpa} or more.`);
  if (me.figures < 2) tips.push('Add numbers to your projects, such as how many people used it or how much time it saved.');
  if (tech && !/git ?hub|gitlab|portfolio|https?:|www\./i.test(resume)) tips.push('Add a link to your GitHub or to a project people can open.');
  if (me.words > 900) tips.push('Shorten your resume. One page is enough for a student.');

  const share = total ? got / total : 0;
  const n = job.needs.length;
  // With one or two skills to go on, a verdict needs a match, and is never "strong".
  const clear = n >= 3 || (matches.length > 0 && (n === 2 || Boolean(open.length || job.cgpa)));
  const verdict = barred ? 'stretch' : !clear ? 'unclear' : n >= 3 && share >= 0.7 && missing < 2 ? 'strong' : share >= 0.35 ? 'possible' : 'stretch';
  const some = matches.length === n ? (n === 1 ? 'the one skill' : n === 2 ? 'both skills' : `all ${n} skills`) : `${matches.length || 'none'} of the ${n} skills`;
  const summary = !n ? 'This job page does not say which skills it wants, so read it yourself before you decide.'
    : n === 1 && !matches.length ? 'This job page names only one skill, and your resume does not show it.' : required >= 3 && required < n ? `Your resume shows ${missing ? `${required - missing || 'none'} of the ${required}` : `all ${required}`} required skills, and ${matches.length || 'none'} of the ${n} this job names in total.` : `Your resume shows ${some} this job names.`;
  return { verdict, summary, warnings, matches: matches.slice(0, 8), gaps: gaps.slice(0, 6), tips: tips.slice(0, 3) };
}
