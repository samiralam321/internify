import { Bell, BellRing } from 'lucide-react';
import { useEffect } from 'react';
import { useAction } from '../lib/api';
import { keepAlerts, turnOff, turnOn, useAlerts } from '../lib/alerts';
import { useBatch } from '../lib/batch';
import { Link } from '../lib/router';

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
