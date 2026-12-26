import { useEffect, useState } from 'react';
import type { Fit, Job } from '../../shared/fit.js';
import { toggleRevised, useRevised } from '../lib/about';
import { tick } from '../lib/device';
import { getJob, useResume } from '../lib/resume';
import type { About } from '../types/live';

type Plan = NonNullable<About['plan']>;

/** True of nearly every first interview, so they help even when the job page cannot be read. */
const ALWAYS: Plan['questions'] = [
  { ask: 'Tell me about yourself.', tip: 'One minute: what you study, the project you are proudest of, and why you want this kind of work.' },
  { ask: 'Walk me through one of your projects.', tip: 'The problem, what you built yourself, one hard part, and what you would change now.' },
  { ask: 'Tell me about a time something went wrong.', tip: 'What happened, what you did about it, and what you do differently since.' },
];

const isList = (quote: string) => quote.split(/[,|•·]/).length > 3;

/** What to do with one line of the resume. It never suggests a fact the resume does not state. */
function advice(quote: string) {
  if (isList(quote)) return 'This only names the skill. If a project used it, say so in that project’s line.';
  if (!/\d/.test(quote)) return 'If you know a number, such as users or time saved, add it.';
  return 'A good line. Keep it near the top and be ready to explain it.';
}

/** A short plan for a role the student saved or applied to. */
export function GetReady({ id, about }: { id: string; about: About | null }) {
  const text = useResume()?.text;
  const done = useRevised()[id] ?? [];
  const [own, setOwn] = useState<{ job: Job | null; fit: Fit | null; topics: Plan['topics'] } | null>(null);
  useEffect(() => {
    let current = true;
    Promise.all([getJob(id).catch(() => null), import('../../shared/fit.js')]).then(([job, { compare, skillsOf, stepFor }]) => {
      const has = text ? skillsOf(text) : new Set<string>();
      const topics = (job?.needs ?? []).slice(0, 4).map((n) => ({ topic: n.any.slice(0, 3).join(' or '), cover: n.any.some((s) => has.has(s)) ? 'You have this. Be ready to say where you used it and what was hard.' : stepFor(n.any[0], has) }));
      if (current) setOwn({ job, fit: job && text ? compare(job, text) : null, topics });
    }, () => { /* the shared plan is still shown */ });
    return () => { current = false; };
  }, [id, text]);

  const topics = about?.plan?.topics ?? own?.topics ?? [];
  const questions = about?.plan?.questions ?? ALWAYS;
  const lines = (own?.fit?.matches ?? []).filter((m, i, all) => m.quote.length > 12 && all.findIndex((x) => x.quote === m.quote) === i)
    // What they built says more than a list of names.
    .sort((a, b) => Number(isList(a.quote)) - Number(isList(b.quote))).slice(0, 3);
  const ticked = topics.filter((t) => done.includes(t.topic)).length;
  return (
    <section className="ready" aria-label="Get ready">
      <div className="readyhead"><h3>Get ready</h3>{topics.length > 0 && <span>{ticked} of {topics.length} revised</span>}</div>
      {topics.length > 0 && <ul className="topics">{topics.map((t) => (
        <li key={t.topic}><label>
          <input type="checkbox" checked={done.includes(t.topic)} onChange={() => { tick(); toggleRevised(id, t.topic); }} />
          <span><b>{t.topic}</b>{t.cover}</span>
        </label></li>
      ))}</ul>}
      <h4>Questions to practise</h4>
      <div className="asks">{questions.map((q) => <details key={q.ask}><summary>{q.ask}</summary><p>{q.tip}</p></details>)}</div>
      {lines.length > 0 && <>
        <h4>Lines in your resume to use</h4>
        <ul className="lines">{lines.map((m) => <li key={m.quote}><q>{m.quote}</q><p>{advice(m.quote)}</p></li>)}</ul>
      </>}
      <p className="hint">{about?.plan ? 'Written by AI from the job page, so check the facts. ' : ''}These are for practice. The company may ask other things.</p>
    </section>
  );
}
