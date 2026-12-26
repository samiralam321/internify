import { useEffect, useMemo } from 'react';
import type { Job } from '../../shared/fit.js';
import { isGood, rate, type Profile, type Rating } from '../../shared/rate.js';
import type { LiveRole } from '../types/live';
import { getJson, useFeed } from './api';
import { useAnswers, useResume, type Resume } from './resume';
import { createStore } from './store';
import { useTracker } from './tracker';

/** How each role on the list fits the resume. All of it is worked out and kept on this device. */
export interface Match extends Pick<Rating, 'verdict' | 'have' | 'of' | 'score'> { good: boolean }
type Kept = { for: string; roles: Record<string, Match> } | null;

const isMatch = (v: unknown): v is Match => { const m = v as Match | null; return typeof m?.verdict === 'string' && typeof m.good === 'boolean' && [m.have, m.of, m.score].every(Number.isFinite); };
// Kept between visits, so the best roles are part of the first picture and the list does not move.
const store = createStore<Kept>('internify:matches', null, (v): v is Kept => v === null || (typeof (v as Kept)?.for === 'string' && typeof (v as NonNullable<Kept>).roles === 'object' && Object.values((v as NonNullable<Kept>).roles ?? {}).every(isMatch)));
const NONE: Record<string, Match> = {};

/** The skills, for alerts that arrive while the app is closed (dev/sw.js). The text of the resume is not in it. */
const ME = 'me-1';
async function tellWorker(me: Profile) {
  try { await (await caches.open(ME)).put('/me', Response.json(me)); } catch { /* alerts then come without a fit */ }
}
async function forgetMatches() {
  if (store.get()) store.set(null);
  mine = null;
  told = null;
  try { await caches.delete(ME); } catch { /* nothing was kept */ }
}

let mine: { at: string; me: Profile } | null = null;
/** Which resume the alerts know. */
let told: string | null = null;
let needs: { at: number; jobs: Record<string, Job> } | null = null;
let asking: Promise<Record<string, Job>> | null = null;
const AGAIN = 5 * 60_000;

async function needsFor(roles: LiveRole[]) {
  const kept = needs;
  // Asked again only when the list holds a role that was not there the last time.
  if (kept && (Date.now() - kept.at < AGAIN || roles.every((r) => r.id in kept.jobs || r.kind === 'challenge'))) return kept.jobs;
  asking ??= getJson<{ needs: Record<string, Job> }>('/api/fit?all=1').then(({ needs: jobs }) => { needs = { at: Date.now(), jobs }; return jobs; }).finally(() => { asking = null; });
  return asking;
}

async function matchAll(resume: Resume, roles: LiveRole[]) {
  const [jobs, { profileOf }] = await Promise.all([needsFor(roles), import('../../shared/fit.js')]);
  if (mine?.at !== resume.at) mine = { at: resume.at, me: profileOf(resume.text) };
  const { me } = mine;
  const out: Record<string, Match> = {};
  for (const r of roles) {
    if (r.kind === 'challenge' || !jobs[r.id]) continue;
    const m = rate(jobs[r.id], me, r.batches);
    if (m.verdict !== 'unclear') out[r.id] = { verdict: m.verdict, have: m.have, of: m.of, score: m.score, good: isGood(m) };
  }
  return out;
}

/** Works out the fit of every role again when the list or the resume changes. */
export function useMatchKeeper() {
  const resume = useResume();
  const { feed } = useFeed();
  useEffect(() => {
    if (!resume) { void forgetMatches(); return undefined; }
    if (!feed?.jobs.length) return undefined;
    let current = true;
    matchAll(resume, feed.jobs).then((roles) => {
      if (current && mine && told !== resume.at) { told = resume.at; void tellWorker(mine.me); }
      const next = { for: resume.at, roles };
      if (current && JSON.stringify(next) !== JSON.stringify(store.get())) store.set(next);
    }, () => { /* offline: the last answers stay, and it is tried again with the next list */ });
    return () => { current = false; };
  }, [resume, feed]);
}

/** The fit of each role, by its id. Null until there is a resume and an answer for it. */
export function useMatches(): Record<string, Match> | null {
  const resume = useResume();
  const kept = store.use();
  const answers = useAnswers();
  return useMemo(() => {
    if (!resume || kept?.for !== resume.at) return null;
    const out = { ...NONE, ...kept.roles };
    // The deeper check knows more than the skill names, so the list says what it said.
    for (const [id, { verdict }] of Object.entries(answers)) if (out[id]) out[id] = { ...out[id], verdict, good: verdict === 'strong' || (verdict === 'possible' && out[id].good) };
    return out;
  }, [resume, kept, answers]);
}

export const byFit = (matches: Record<string, Match>) => {
  const worth = (r: LiveRole) => { const m = matches[r.id]; return m ? (m.verdict === 'strong' ? 4 : m.verdict === 'possible' ? 2 : 0) + m.score : -1; };
  return (a: LiveRole, b: LiveRole) => worth(b) - worth(a);
};

const MOST = 5;
/** The few roles that fit best and were not applied to yet. */
export function useBest(roles: LiveRole[], matches: Record<string, Match> | null): LiveRole[] {
  const items = useTracker();
  return useMemo(() => (matches ? roles.filter((r) => matches[r.id]?.good && (items[r.id]?.stage ?? 'saved') === 'saved').sort(byFit(matches)).slice(0, MOST) : []), [roles, matches, items]);
}
