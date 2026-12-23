import { useEffect, useState, type FormEvent } from 'react';
import { act, useAction, useReferrals } from '../lib/api';
import type { Me } from '../types/live';

const PERSONAL = /@(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|icloud|proton|protonmail|rediffmail|zoho)\./i;

/** Email a code, then type it in. For a work address this is also the employment check. */
export function SignIn({ work = false, prefix = '', hint, onDone }: { work?: boolean; /** Keeps ids apart when two forms can be on one page. */ prefix?: string; hint?: string; onDone?: (me: Me) => Promise<unknown> }) {
  const { reload } = useReferrals();
  const { busy, error, run, setError } = useAction();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    if (work && PERSONAL.test(email)) { setError('Use your company email. A personal address cannot show where you work.'); return; }
    if (await run(() => act('login.start', { email }))) { setSent(true); setCode(''); setWait(40); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!sent) void send();
    else void run(async () => { await act('login.finish', { email, code }); const me = await reload(); if (me) await onDone?.(me); });
  };

  return (
    <form className="form" onSubmit={submit}>
      {!sent ? (
        <div className="field">
          <label htmlFor={`${prefix}email`}>{work ? 'Your company email' : 'Your email'}</label>
          <input id={`${prefix}email`} className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={work ? 'you@company.com' : 'you@example.com'} />
          <span className="hint">{work ? 'We send a 6-digit code there. Opening it proves you work at the company. The address is never shown to anyone.' : hint ?? 'We send a 6-digit code. There is no password. Employees see this address only if they agree to refer you.'}</span>
        </div>
      ) : (
        <div className="field">
          <label htmlFor={`${prefix}code`}>Code sent to {email}</label>
          <input id={`${prefix}code`} className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          <span className="hint">It works for 10 minutes. Check spam if it is not there.{import.meta.env.DEV && <> Local mailbox: <a className="textlink" href="/__mail" target="_blank" rel="noreferrer">open</a></>}</span>
        </div>
      )}
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions">
        <button className="btn solid" disabled={busy || (sent && code.length < 6)}>{busy ? 'One moment…' : sent ? 'Confirm code' : 'Email me a code'}</button>
        {sent && <button type="button" className="btn" disabled={busy || wait > 0} onClick={() => void send()}>{wait > 0 ? `Resend in ${wait}s` : 'Resend code'}</button>}
        {sent && <button type="button" className="textlink" onClick={() => { setSent(false); setError(null); }}>Change email</button>}
      </div>
    </form>
  );
}
