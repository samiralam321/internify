// Whether a job title is a software role. Titles are short and messy, so the
// answer can be "not clear": those are never hidden from anyone.

// Someone who hires or sells is not a developer, even when the title says whom or what.
const NEVER = /\b(talent acquisition|recruiters?|human resources?|hr|sales|pre-?sales|business develop\w*|learning (and|&) development)\b/i;
const YES = new RegExp([
  String.raw`\b(sde|sdet|swe|mts|sre)([- ]?(\d|i{1,3}))?\b`, String.raw`\bmember of technical staff\b`,
  String.raw`\bsoftware\W+(\w+\W+){0,2}?(engineer|develop|dev\b|program|intern|trainee|apprentice|test)`,
  String.raw`\b(developers?|programmers?|coders?)\b`, String.raw`\b(back|front)[- ]?end\b`, String.raw`\bfull[- ]?stack\b`,
  String.raw`\b(web|app|application|mobile|android|ios|flutter|react|node|java|python|golang|system|systems|platform)\W+(develop|engineer|intern)`,
].join('|'), 'i');
const NO = new RegExp(String.raw`\b(` + [
  'analysts?', 'analytics', 'data scien\\w*', 'data annotat\\w*', 'data entry', 'machine learning', 'ml', 'applied scien\\w*', 'research - ai & data',
  'people (operations|ops|partner)', 'customer', 'support', 'service desk', 'service operations?', 'operations', 'field service', 'social media', 'marketing', 'content', 'copywrit\\w*', 'seo',
  'finance', 'financial', 'account(s|ant|ants|ing)?', 'audit\\w*', 'tax', 'broking', 'legal', 'law', 'business growth', 'consultants?',
  'product (manage\\w*|design\\w*)', 'project manage\\w*', 'program manage\\w*', 'graphic', 'ui/?ux', 'ux', 'video edit\\w*', 'supply chain', 'procurement', 'logistics',
  'hardware', 'mechanical', 'civil', 'electrical', 'chemical', 'vlsi', 'cyber ?security', 'information security', 'reviewers?', 'quiz', 'bootcamp',
].join('|') + String.raw`)\b`, 'i');

/** @param {string} title @returns {boolean | null} null when the title does not say */
export function isSoftware(title) {
  if (NEVER.test(title)) return false;
  if (YES.test(title)) return true;
  return NO.test(title) ? false : null;
}
