import { BadgeCheck, CircleAlert, Clock, ExternalLink, Flag } from 'lucide-react';
import { useState } from 'react';
import { report } from '../lib/about';
import { useAction } from '../lib/api';
import { tick } from '../lib/device';
import { ago, plural } from '../lib/format';
import type { About, LiveRole } from '../types/live';

/** Why this job can be trusted, or what to be careful about. */
export function Proof({ role, about, now }: { role: LiveRole; about: About | null; now: number }) {
  const [step, setStep] = useState<'closed' | 'open' | 'sent'>('closed');
  const { busy, error, run } = useAction();
  const send = (kind: 'closed' | 'fake') => run(async () => { tick(); await report(role.id, kind); setStep('sent'); });
  return (
    <section className="proof" aria-label="Can I trust this job?">
      <ul>
        {role.official
          ? <li className="ok"><BadgeCheck size={18} aria-hidden="true" /><span><b>Official page.</b> Apply opens {role.applyHost}, the company’s own site or hiring system.</span></li>
          : <li><ExternalLink size={18} aria-hidden="true" /><span><b>Not the company’s own site.</b> Apply opens {role.applyHost}, and whoever shared the link may earn from it.</span></li>}
        {about?.openAt && !about.closed && <li className="ok"><Clock size={18} aria-hidden="true" /><span><b>Checked open {ago(about.openAt, now)}.</b></span></li>}
        {about && about.closed > 0 && <li className="care"><CircleAlert size={18} aria-hidden="true" /><span><b>{plural(about.closed, 'student says', 'students say')} this is closed.</b> Check the page before you prepare.</span></li>}
        {about && about.fake > 0 && <li className="care"><CircleAlert size={18} aria-hidden="true" /><span><b>{plural(about.fake, 'student says', 'students say')} this looks fake.</b> Share no documents until you are sure.</span></li>}
        {about?.fee && <li className="care"><CircleAlert size={18} aria-hidden="true" /><span><b>The job page mentions a fee.</b> Real employers do not charge you to apply.</span></li>}
      </ul>
      {!role.official && !about?.fee && <p className="hint">Never pay a fee to apply.</p>}
      {error && <p className="note bad" role="alert">{error}</p>}
      {step === 'closed' && <button type="button" className="quiet" onClick={() => setStep('open')}><Flag size={14} aria-hidden="true" />Report a problem</button>}
      {step === 'open' && (
        <div className="actions">
          <button type="button" className="btn small" disabled={busy} onClick={() => void send('closed')}>This is closed</button>
          <button type="button" className="btn small" disabled={busy} onClick={() => void send('fake')}>This looks fake</button>
          <button type="button" className="quiet" disabled={busy} onClick={() => setStep('closed')}>Cancel</button>
        </div>
      )}
      {step === 'sent' && <p className="hint" role="status">Thank you. Others are warned when more students say the same.</p>}
    </section>
  );
}

/** What students heard from this company. Shown only when enough of them told us. */
export function Replies({ about, company }: { about: About | null; company: string }) {
  if (!about?.replies || !company) return null;
  const { told, calls, no } = about.replies;
  const rest = told - calls - no;
  const said = [`${calls || 'none'} reached the next round`, no && `${no} ${no === 1 ? 'was' : 'were'} told no`, rest && `${rest} heard nothing yet`].filter(Boolean);
  return (
    <section className="replies" aria-label="What students heard back">
      <h3>Does {company} reply?</h3>
      <div className="replybar" aria-hidden="true">{calls > 0 && <i className="call" style={{ flexGrow: calls }} />}{no > 0 && <i className="no" style={{ flexGrow: no }} />}{rest > 0 && <i style={{ flexGrow: rest }} />}</div>
      <p>Of {told} students who told us: {said.join(', ')}.</p>
    </section>
  );
}
