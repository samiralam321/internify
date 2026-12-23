import { Check, FileText, Minus, Sparkles } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import type { Fit } from '../../shared/fit.js';
import { message, post, useAction, useReferrals } from '../lib/api';
import { MAX_RESUME, MIN_JOB, MIN_RESUME, forgetResume, getJob, keepJob, pastedJob, readPdf, saveAnswer, saveResume, useAnswers, useResume } from '../lib/resume';
import { say } from '../lib/snack';
import { SignIn } from './SignIn';

const VERDICT = { strong: 'Strong fit', possible: 'Possible fit', stretch: 'A stretch', unclear: 'Hard to tell' };
const NONE: number[] = [];

/** "Am I a good fit?" for one role. The resume is compared here, on the device. */
export function FitCheck({ id, title, batches = NONE }: { id: string; title: string; batches?: number[] }) {
  const resume = useResume();
  const answer = useAnswers()[id];
  const [step, setStep] = useState<'show' | 'resume' | 'job'>('show');
  const [found, setFound] = useState<{ fit: Fit | null } | { error: string } | null>(null);
  const [turn, setTurn] = useState(0);
  const text = resume?.text;
  // The two lists have the same years while the page is open, whatever the array.
  const years = batches.join();

  useEffect(() => {
    if (!text) return undefined;
    let current = true;
    Promise.all([getJob(id), import('../../shared/fit.js')]).then(
      ([job, { compare }]) => { if (current) setFound({ fit: job && compare(job, text, years ? years.split(',').map(Number) : []) }); },
      (err: unknown) => { if (current) setFound({ error: message(err) }); },
    );
    return () => { current = false; };
  }, [id, text, years, turn]);

  const again = () => { setFound(null); setStep('show'); setTurn((n) => n + 1); };
  let body;
  if (step === 'resume') body = <ResumeForm start={text ?? ''} onDone={again} onCancel={() => setStep('show')} />;
  else if (!text) body = (
    <>
      <p>Add your resume once. Every role then shows what matches and what is missing. It is free, and your resume stays on this device unless you ask for an AI check.</p>
      <button type="button" className="btn small" onClick={() => setStep('resume')}><FileText size={16} aria-hidden="true" />Add my resume</button>
    </>
  );
  else if (!found) body = <p role="status">Reading the job page…</p>;
  else if ('error' in found) body = (
    <>
      <p className="note bad" role="alert">{found.error}</p>
      <button type="button" className="btn small" onClick={again}>Try again</button>
    </>
  );
  else if (!found.fit || step === 'job') body = <JobForm id={id} title={title} onDone={again} onCancel={found.fit ? () => setStep('show') : undefined} />;
  else body = (
    <>
      <Result fit={answer ?? found.fit} byAi={Boolean(answer)}>
        {!answer && <AskAi id={id} title={title} resume={text} onNeedJob={() => setStep('job')} />}
      </Result>
      <div className="actions">
        <button type="button" className="btn small" onClick={() => setStep('resume')}>Change resume</button>
        {found.fit.verdict === 'unclear' && <button type="button" className="btn small" onClick={() => setStep('job')}>Paste the job description</button>}
      </div>
    </>
  );
  return <section className="fitcheck" aria-label="Am I a good fit?"><h3>Am I a good fit?</h3>{body}</section>;
}

function ResumeForm({ start, onDone, onCancel }: { start: string; onDone: () => void; onCancel: () => void }) {
  const [text, setText] = useState(start);
  const { busy, error, run } = useAction();
  const field = useId();
  const size = text.trim().length;
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (size >= MIN_RESUME) { saveResume(text.trim()); onDone(); } }}>
      <div>
        <label className="btn small pick">
          <FileText size={16} aria-hidden="true" />{busy ? 'Reading…' : 'Choose your resume PDF'}
          <input type="file" className="sr" accept="application/pdf,.pdf" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void run(async () => setText(await readPdf(file))); }} />
        </label>
      </div>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="field">
        <label htmlFor={field}>{size ? 'Your resume text' : 'Or paste your resume text'}</label>
        <textarea id={field} className="input" value={text} maxLength={MAX_RESUME} onChange={(e) => setText(e.target.value)} />
        <span className="hint">{size > 0 && size < MIN_RESUME ? 'Add a little more, such as your skills and projects.' : 'It stays on this device unless you ask for an AI check.'}</span>
      </div>
      <div className="actions">
        <button className="btn small solid" disabled={busy || size < MIN_RESUME}>Use this resume</button>
        <button type="button" className="btn small" onClick={onCancel}>Cancel</button>
        {start && <button type="button" className="btn small" onClick={() => { forgetResume(); onCancel(); say('Resume removed from this device'); }}>Remove resume</button>}
      </div>
    </form>
  );
}

function JobForm({ id, title, onDone, onCancel }: { id: string; title: string; onDone: () => void; onCancel?: () => void }) {
  const [text, setText] = useState('');
  const { busy, run } = useAction();
  const field = useId();
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void run(async () => { keepJob(id, (await import('../../shared/fit.js')).readJob(text, title), text.trim()); onDone(); }); }}>
      <div className="field">
        <label htmlFor={field}>Paste the job description</label>
        <textarea id={field} className="input" value={text} maxLength={15_000} onChange={(e) => setText(e.target.value)} />
        <span className="hint">{onCancel ? 'Copy the full description from the job page and paste it here.' : 'We cannot read this job page. Open it with Apply, copy the description and paste it here.'}</span>
      </div>
      <div className="actions">
        <button className="btn small solid" disabled={busy || text.trim().length < MIN_JOB}>Compare</button>
        {onCancel && <button type="button" className="btn small" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/** Offers the deeper check. Nothing is sent before the student presses the second button. */
function AskAi({ id, title, resume, onNeedJob }: { id: string; title: string; resume: string; onNeedJob: () => void }) {
  const { ai, me } = useReferrals();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  if (!ai) return null;
  const ask = () => run(async () => {
    const got = await post<{ fit: Fit; left: number } | { need: 'job' }>('/api/fit', { id, title, resume, job: pastedJob(id) });
    if ('need' in got) { say('Paste the job description first'); onNeedJob(); return; }
    // Kept even when the student has moved on to another role meanwhile.
    saveAnswer(id, got.fit);
    say(got.left ? `${got.left} AI ${got.left === 1 ? 'check' : 'checks'} left today` : 'That was your last AI check for today');
  });
  if (!open) return <button type="button" className="btn small solid" onClick={() => setOpen(true)}><Sparkles size={16} aria-hidden="true" />Get a deeper check with AI</button>;
  if (!me) return (
    <div className="askai">
      <p>Sign in, so the free AI checks are shared fairly.</p>
      <SignIn prefix="fit-" hint="We send a 6-digit code. There is no password." />
    </div>
  );
  return (
    <div className="askai">
      <p>This sends your resume text and this job to Groq, a free AI service. Your email, phone number and links are taken out first. We do not store your resume.</p>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn small solid" disabled={busy} onClick={() => void ask()}>{busy ? 'Checking…' : 'Send and check'}</button>
        {!busy && <button type="button" className="btn small" onClick={() => setOpen(false)}>Not now</button>}
      </div>
      <p role="status">{busy && 'This usually takes a few seconds.'}</p>
    </div>
  );
}

function Result({ fit, byAi, children }: { fit: Fit; byAi: boolean; children: ReactNode }) {
  return (
    <div className="fitresult">
      <p className={`verdict ${fit.verdict}`}>{VERDICT[fit.verdict]}</p>
      <p>{fit.summary}</p>
      {fit.warnings.length > 0 && <p className="note"><b>Check if you can apply.</b> {fit.warnings.join(' ')}</p>}
      {children}
      {fit.matches.length > 0 && <><h4>What matches</h4><ul>{fit.matches.map((m) => <li key={m.need}><Check size={18} aria-hidden="true" /><div><b>{m.need}</b><p>Your resume says “{m.quote}”</p></div></li>)}</ul></>}
      {fit.gaps.length > 0 && <><h4>What is missing</h4><ul>{fit.gaps.map((g) => <li key={g.need}><Minus size={18} aria-hidden="true" /><div><b>{g.need}{g.must && <span> Required</span>}</b><p>{g.step}</p></div></li>)}</ul></>}
      {fit.tips.length > 0 && <><h4>Improve your resume for this job</h4><ul className="plain">{fit.tips.map((t) => <li key={t}>{t}</li>)}</ul></>}
      <p className="hint">{byAi ? 'Checked by AI, which can be wrong.' : 'This compares skill names, so it can miss things.'} Read the job page before you decide.</p>
    </div>
  );
}
