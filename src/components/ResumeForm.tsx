import { FileText } from 'lucide-react';
import { useId, useState } from 'react';
import { useAction } from '../lib/api';
import { MAX_RESUME, MIN_RESUME, forgetResume, readPdf, saveResume } from '../lib/resume';
import { say } from '../lib/snack';

/** Choosing a PDF is enough: the result shows at once. Pasting is there for people without one. */
export function ResumeForm({ kept, onDone, onCancel }: { kept: boolean; onDone: () => void; onCancel: () => void }) {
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
