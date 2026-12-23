import { ArrowUpRight, Check, ClipboardPaste, FileText, Minus, Sparkles } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import type { Fit } from '../../shared/fit.js';
import { message, post, useAction, useReferrals } from '../lib/api';
import { MAX_RESUME, MIN_JOB, MIN_RESUME, forgetResume, getJob, keepJob, pastedJob, readPdf, saveAnswer, saveResume, useAnswers, useResume } from '../lib/resume';
import { Link } from '../lib/router';
import { say } from '../lib/snack';
import { FitBars } from './FitBars';
import { SignIn } from './SignIn';

const VERDICT = { strong: 'Strong fit', possible: 'Possible fit', stretch: 'A stretch', unclear: 'Hard to tell' };
const NONE: number[] = [];

/** "Am I a good fit?" for one role. The resume is compared here, on the device. */
export function FitCheck({ id, title, batches = NONE, applyUrl }: { id: string; title: string; batches?: number[]; applyUrl?: string }) {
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
  // The verdict and the diagram sit beside the question, so the answer is the first thing seen.
  const fit = text && step === 'show' && found && 'fit' in found ? found.fit && (answer ?? found.fit) : null;
  let body;
  if (step === 'resume') body = <ResumeForm kept={Boolean(text)} onDone={again} onCancel={() => setStep('show')} />;
  else if (!text) body = (
    <>
      <p>Add your resume once to see how well you match every role. It is free.</p>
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
  else if (!found.fit || step === 'job') body = <JobForm id={id} title={title} applyUrl={applyUrl} onDone={again} onCancel={found.fit ? () => setStep('show') : undefined} />;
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
  return (
    <section className="fitcheck" aria-label="Am I a good fit?">
      <div className="fithead">
        <div>
          <h3>Am I a good fit?</h3>
          {fit && <p className="verdict">{VERDICT[fit.verdict]}</p>}
        </div>
        {fit && <FitBars fit={fit} />}
      </div>
      {body}
    </section>
  );
}

/** Choosing a PDF is enough: the result shows at once. Pasting is there for people without one. */
function ResumeForm({ kept, onDone, onCancel }: { kept: boolean; onDone: () => void; onCancel: () => void }) {
  const [text, setText] = useState('');
  const [paste, setPaste] = useState(false);
  const { busy, error, run } = useAction();
  const field = useId();
  const size = text.trim().length;
  const read = (file: File) => run(async () => {
    const found = (await readPdf(file)).trim().slice(0, MAX_RESUME);
    if (found.length < MIN_RESUME) { setPaste(true); throw new Error('That PDF has too little text in it, maybe because it is a picture. Paste the text instead.'); }
    saveResume(found);
    onDone();
  });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (size >= MIN_RESUME) { saveResume(text.trim()); onDone(); } }}>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions">
        <label className={paste ? 'btn small pick' : 'btn small solid pick'}>
          <FileText size={16} aria-hidden="true" />{busy ? 'Reading…' : 'Choose your resume PDF'}
          <input type="file" className="sr" accept="application/pdf,.pdf" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void read(file); }} />
        </label>
        {!paste && <button type="button" className="btn small" onClick={() => setPaste(true)}>Paste text instead</button>}
        {!paste && <button type="button" className="btn small" onClick={onCancel}>Cancel</button>}
      </div>
      {paste && (
        <div className="field">
          <label htmlFor={field}>Paste your resume</label>
          <textarea id={field} className="input" value={text} maxLength={MAX_RESUME} onChange={(e) => setText(e.target.value)} />
          {size > 0 && size < MIN_RESUME && <span className="hint">Add a little more, such as your skills and projects.</span>}
        </div>
      )}
      <p className="hint">Stays on this device unless you use the AI check.</p>
      {(paste || kept) && <div className="actions">
        {paste && <button className="btn small solid" disabled={busy || size < MIN_RESUME}>Use this resume</button>}
        {paste && <button type="button" className="btn small" onClick={onCancel}>Cancel</button>}
        {kept && <button type="button" className="btn small" onClick={() => { forgetResume(); onCancel(); say('Resume removed from this device'); }}>Remove resume</button>}
      </div>}
    </form>
  );
}

/** For a page we may not or cannot read: the student copies the text there, and one tap here does the rest. */
function JobForm({ id, title, applyUrl, onDone, onCancel }: { id: string; title: string; applyUrl?: string; onDone: () => void; onCancel?: () => void }) {
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(!navigator.clipboard?.readText);
  const { busy, error, run } = useAction();
  const field = useId();
  const linkedIn = applyUrl !== undefined && URL.canParse(applyUrl) && /(^|\.)linkedin\.com$/.test(new URL(applyUrl).hostname);
  const compare = async (job: string) => { keepJob(id, (await import('../../shared/fit.js')).readJob(job, title), job); onDone(); };
  const paste = () => run(async () => {
    let copied;
    try { copied = (await navigator.clipboard.readText()).trim(); } catch { setTyping(true); throw new Error('Your browser did not let us paste. Hold the box below and choose Paste.'); }
    if (copied.length < MIN_JOB) throw new Error('That is too short to be a job description. Open the job, copy all of “About the job”, then try again.');
    await compare(copied.slice(0, 15_000));
  });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void run(() => compare(text.trim())); }}>
      <p className="hint">{linkedIn ? 'LinkedIn does not let other apps read its jobs.' : 'This job page cannot be read by other apps.'} Open the job, copy its description, then come back and tap Paste.</p>
      {error && <p className="note bad" role="alert">{error}</p>}
      {typing && <div className="field">
        <label htmlFor={field}>Job description</label>
        <textarea id={field} className="input" value={text} maxLength={15_000} onChange={(e) => setText(e.target.value)} />
      </div>}
      <div className="actions">
        {applyUrl && <a className="btn small" href={applyUrl} target="_blank" rel="noopener noreferrer">Open the job<ArrowUpRight size={14} aria-hidden="true" /></a>}
        {typing
          ? <button className="btn small solid" disabled={busy || text.trim().length < MIN_JOB}>Compare</button>
          : <button type="button" className="btn small solid" disabled={busy} onClick={() => void paste()}><ClipboardPaste size={16} aria-hidden="true" />{busy ? 'One moment…' : 'Paste and compare'}</button>}
        {onCancel && <button type="button" className="btn small" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/** Offers the deeper check. Nothing is sent before the student presses it, and the link beside it says what happens with the resume. */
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
  if (open && !me) return (
    <div className="askai">
      <p>Sign in, so the free AI checks are shared fairly.</p>
      <SignIn prefix="fit-" hint="We send a 6-digit code. There is no password." />
    </div>
  );
  return (
    <div className="askai">
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn small solid" disabled={busy} onClick={() => { if (me) void ask(); else setOpen(true); }}><Sparkles size={16} aria-hidden="true" />{busy ? 'Checking…' : 'Get a deeper check with AI'}</button>
        <Link to="/privacy" className="quiet">How AI uses my resume</Link>
      </div>
      <p role="status" className="sr">{busy && 'Checking your fit. This usually takes a few seconds.'}</p>
    </div>
  );
}

function Result({ fit, byAi, children }: { fit: Fit; byAi: boolean; children: ReactNode }) {
  return (
    <div className="fitresult">
      <p>{fit.summary}</p>
      {fit.warnings.length > 0 && <p className="note"><b>Check if you can apply.</b> {fit.warnings.join(' ')}</p>}
      {children}
      {fit.matches.length > 0 && <><h4>What matches</h4><ul>{fit.matches.map((m) => <li key={m.need}><Check size={18} aria-hidden="true" /><div><b>{m.need}</b><p>“{m.quote}”</p></div></li>)}</ul></>}
      {fit.gaps.length > 0 && <><h4>What is missing</h4><ul>{fit.gaps.map((g) => <li key={g.need}><Minus size={18} aria-hidden="true" /><div><b>{g.need}{g.must && <span> Required</span>}</b><p>{g.step}</p></div></li>)}</ul></>}
      {fit.tips.length > 0 && <><h4>Improve your resume for this job</h4><ul className="plain">{fit.tips.map((t) => <li key={t}>{t}</li>)}</ul></>}
      <p className="hint">{byAi ? 'Checked by AI, which can be wrong.' : 'This compares skill names, so it can miss things.'} Read the job page before you decide.</p>
    </div>
  );
}
