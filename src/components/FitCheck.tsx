import { Check, FileText, Minus } from 'lucide-react';
import { useId, useState } from 'react';
import { post, useAction, useReferrals } from '../lib/api';
import { ago, useNow } from '../lib/format';
import { MAX_RESUME, MIN_RESUME, forgetResume, readPdf, saveFit, saveResume, useFits, useResume, type Fit, type SavedFit } from '../lib/resume';
import { say } from '../lib/snack';
import { SignIn } from './SignIn';

const VERDICT = { strong: 'Strong fit', possible: 'Possible fit', stretch: 'A stretch' };

/** "Am I a good fit?" for one role. Nothing is sent until the student presses the button for it. */
export function FitCheck({ id, title }: { id: string; title: string }) {
  const { fit: on, me } = useReferrals();
  const resume = useResume();
  const saved = useFits()[id];
  const now = useNow();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [needJob, setNeedJob] = useState(false);
  const [job, setJob] = useState('');
  const field = useId();
  if (!on) return null;

  const check = () => run(async () => {
    const answer = await post<{ fit: Fit; left: number } | { need: 'job' }>('/api/fit', { id, title, resume: resume?.text, ...(needJob && { job }) });
    if ('need' in answer) { setNeedJob(true); return; }
    // Kept even when the student has moved on to another role meanwhile.
    saveFit(id, answer.fit);
    setOpen(false);
    setNeedJob(false);
    say(answer.left ? `${answer.left} ${answer.left === 1 ? 'check' : 'checks'} left today` : 'That was your last check for today');
  });

  let body;
  if (saved && !open) body = <Result saved={saved} old={Boolean(resume && resume.at > saved.at)} now={now} onAgain={() => setOpen(true)} />;
  else if (!open) body = (
    <>
      <p>See what in your resume matches this job, and what is missing.</p>
      <button type="button" className="btn small" onClick={() => setOpen(true)}><FileText size={16} aria-hidden="true" />Check my fit</button>
    </>
  );
  else if (!resume || editing) body = <ResumeForm start={resume?.text ?? ''} onDone={() => setEditing(false)} onCancel={() => { if (editing) setEditing(false); else setOpen(false); }} />;
  else if (!me) body = (
    <>
      <p>Sign in, so every student gets a fair number of free checks.</p>
      <SignIn prefix="fit-" hint="We send a 6-digit code. There is no password." />
    </>
  );
  else body = (
    <>
      {needJob && (
        <div className="field">
          <label htmlFor={field}>Paste the job description</label>
          <textarea id={field} className="input" value={job} maxLength={12_000} onChange={(e) => setJob(e.target.value)} />
          <span className="hint">We could not read it from the job page. Open the job with Apply, copy the description, and paste it here.</span>
        </div>
      )}
      <p>Your resume text and this job go to Claude, an AI by Anthropic. We do not store your resume.</p>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn small solid" disabled={busy || (needJob && job.trim().length < 200)} onClick={() => void check()}>{busy ? 'Comparing…' : 'Compare now'}</button>
        {!busy && <button type="button" className="btn small" onClick={() => setEditing(true)}>Change resume</button>}
        {!busy && <button type="button" className="btn small" onClick={() => { forgetResume(); setOpen(false); say('Resume removed from this device'); }}>Remove resume</button>}
      </div>
      <p className="wait" role="status">{busy && 'This can take up to a minute. You can keep browsing.'}</p>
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
        <label htmlFor={field}>{size ? 'This text is used' : 'Or paste your resume text'}</label>
        <textarea id={field} className="input" value={text} maxLength={MAX_RESUME} onChange={(e) => setText(e.target.value)} />
        <span className="hint">{size > 0 && size < MIN_RESUME ? 'Add a little more, such as your skills and projects.' : 'The PDF stays on this device. Remove anything you do not want to share. Emails and phone numbers are never sent.'}</span>
      </div>
      <div className="actions">
        <button className="btn small solid" disabled={busy || size < MIN_RESUME}>Use this resume</button>
        <button type="button" className="btn small" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function Result({ saved: { fit, at }, old, now, onAgain }: { saved: SavedFit; old: boolean; now: number; onAgain: () => void }) {
  return (
    <div className="fitresult">
      <p className={`verdict ${fit.verdict}`}>{VERDICT[fit.verdict]}</p>
      <p>{fit.summary}</p>
      {fit.eligibility && <p className="note"><b>Check if you can apply.</b> {fit.eligibility}</p>}
      {fit.matches.length > 0 && <><h4>What matches</h4><ul>{fit.matches.map((m) => <li key={m.need}><Check size={18} aria-hidden="true" /><div><b>{m.need}</b><p>Your resume says “{m.quote}”</p></div></li>)}</ul></>}
      {fit.gaps.length > 0 && <><h4>What is missing</h4><ul>{fit.gaps.map((g) => <li key={g.need}><Minus size={18} aria-hidden="true" /><div><b>{g.need}{g.must && <span> Required</span>}</b><p>{g.step}</p></div></li>)}</ul></>}
      {fit.tips.length > 0 && <><h4>Improve your resume for this job</h4><ul className="plain">{fit.tips.map((t) => <li key={t}>{t}</li>)}</ul></>}
      <p className="hint">Checked {ago(at, now)}{old && ' with your earlier resume'}. AI can be wrong, so read the job page before you decide.</p>
      <button type="button" className="btn small" onClick={onAgain}>Check again</button>
    </div>
  );
}
