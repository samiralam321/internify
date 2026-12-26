// How well a student matches a job, from short facts about both. It needs nothing else,
// so the list, the fit check and the alerts (dev/sw.js gets a copy at build time) always agree.

/** What a resume shows, without its text. @typedef {{skills: string[], year: number | null, cgpa: number | null, phd: boolean, master: boolean}} Profile */
/** `score` puts one role above another: a match on many skills counts more than one on two. @typedef {{verdict: 'strong' | 'possible' | 'stretch' | 'unclear', barred: boolean, have: number, of: number, missing: number, score: number}} Rating */

/** @param {import('./fit.js').Job} job @param {Profile} me @param {number[]} [batches] The years on the role itself, which count more than those in its text. @returns {Rating} */
export function rate(job, me, batches = []) {
  const open = batches.length ? batches : job.batches;
  const has = new Set(me.skills);
  const weight = [0.5, 1, 2.5];
  let got = 0;
  let total = 0;
  let have = 0;
  let missing = 0;
  for (const n of job.needs) {
    total += weight[n.level];
    if (n.any.some((a) => has.has(a))) { have += 1; got += weight[n.level]; } else if (n.level === 2) missing += 1;
  }
  const barred = Boolean(
    (open.length && me.year && !open.includes(me.year)) || (job.cgpa && me.cgpa && me.cgpa < job.cgpa) || (job.phd && !me.phd) || (job.master && !me.master)
    // A role that names coming batches is for students, whatever its page says about years.
    || (job.years && job.years >= 2 && !open.some((y) => y >= new Date().getFullYear())));
  const share = total ? got / total : 0;
  const of = job.needs.length;
  // With one or two skills to go on, a verdict needs a match, and is never "strong".
  const clear = of >= 3 || (have > 0 && (of === 2 || Boolean(open.length || job.cgpa)));
  const verdict = barred ? 'stretch' : !clear ? 'unclear' : of >= 3 && share >= 0.7 && missing < 2 ? 'strong' : share >= 0.35 ? 'possible' : 'stretch';
  return { verdict, barred, have, of, missing, score: got / (total + 3) };
}

/** Worth putting in front of a student: strong, or possible with two or more skills shown and at least half of all. @param {Pick<Rating, 'verdict' | 'have' | 'of' | 'score'>} r */
export const isGood = (r) => r.verdict === 'strong' || (r.verdict === 'possible' && r.have >= 2 && r.have * 2 >= r.of && r.score >= 0.4);
