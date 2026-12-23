import { Bell, BellRing } from 'lucide-react';
import { useEffect } from 'react';
import { say } from '../lib/snack';
import { useAction } from '../lib/api';
import { keepAlerts, turnOff, turnOn, useAlerts } from '../lib/alerts';
import { useBatch } from '../lib/batch';
import { Link } from '../lib/router';

/** The same switch as a bell in the phone's top bar. */
export function AlertIcon() {
  const state = useAlerts();
  const batch = useBatch();
  const { busy, run } = useAction();
  useEffect(() => keepAlerts(batch), [batch]);
  if (state === 'none') return null;
  if (state === 'install' || state === 'blocked') return <Link to="/app" className="onband square" aria-label={state === 'blocked' ? 'Alerts are blocked. See how to allow them' : 'Get alerts'}><Bell size={18} aria-hidden="true" /></Link>;
  const on = state === 'on';
  const flip = () => run(async () => {
    try { await (on ? turnOff() : turnOn(batch)); say(on ? 'Alerts are off' : 'Alerts are on for new roles and your tracker'); } catch (err) { say(err instanceof Error ? err.message : 'That did not work. Try again.'); }
  });
  return <button type="button" className={`onband square${on ? ' lit' : ''}`} aria-pressed={on} aria-label="Alerts for new roles and your tracker" disabled={busy} onClick={() => void flip()}>{on ? <BellRing size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}</button>;
}

/** Turns alerts for new roles on or off, or says what is stopping them. */
export function AlertButton({ className = 'btn small' }: { className?: string }) {
  const state = useAlerts();
  const batch = useBatch();
  const { busy, error, run } = useAction();
  useEffect(() => keepAlerts(batch), [batch]);
  if (state === 'none') return null;
  if (state === 'install' || state === 'blocked') return <Link to="/app" className={className}><Bell size={16} aria-hidden="true" />{state === 'blocked' ? 'Alerts blocked' : 'Get alerts'}</Link>;
  const on = state === 'on';
  return (
    <>
      <button type="button" className={className} aria-pressed={on} disabled={busy} onClick={() => void run(() => (on ? turnOff() : turnOn(batch)))}>
        {on ? <BellRing size={16} aria-hidden="true" /> : <Bell size={16} aria-hidden="true" />}{busy ? 'One moment…' : on ? 'Alerts on' : 'Alert me'}
      </button>
      {error && <p className="note bad" role="alert">{error}</p>}
    </>
  );
}
