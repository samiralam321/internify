import { Bell, BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { say } from '../lib/snack';
import { useAction } from '../lib/api';
import { keepAlerts, setChoice, testAlert, turnOff, turnOn, useAlerts, useChoice, type Choice } from '../lib/alerts';
import { BATCHES } from '../lib/batch';
import { Link } from '../lib/router';

function useKept(want: Choice) {
  const key = JSON.stringify(want);
  useEffect(() => keepAlerts(JSON.parse(key) as Choice), [key]);
}

/** The same switch as a bell in the phone's top bar. */
export function AlertIcon() {
  const state = useAlerts();
  const want = useChoice();
  const { busy, run } = useAction();
  useKept(want);
  if (state === 'none') return null;
  if (state === 'install' || state === 'blocked') return <Link to="/app" className="onband square" aria-label={state === 'blocked' ? 'Alerts are blocked. See how to allow them' : 'Get alerts'}><Bell size={18} aria-hidden="true" /></Link>;
  // Once on, the bell opens the settings, so a stray tap cannot switch alerts off.
  if (state === 'on') return <Link to="/app" className="onband square lit" aria-label="Alerts are on. Open alert settings"><BellRing size={18} aria-hidden="true" /></Link>;
  const start = () => run(async () => {
    try { await turnOn(want); say('Alerts are on for new roles and your tracker'); } catch (err) { say(err instanceof Error ? err.message : 'That did not work. Try again.'); }
  });
  return <button type="button" className="onband square" aria-label="Turn on alerts for new roles and your tracker" disabled={busy} onClick={() => void start()}><Bell size={18} aria-hidden="true" /></button>;
}

/** Turns alerts for new roles on and leads to their settings, or says what is stopping them. */
export function AlertButton({ className = 'btn small' }: { className?: string }) {
  const state = useAlerts();
  const want = useChoice();
  const { busy, error, run } = useAction();
  useKept(want);
  if (state === 'none') return null;
  if (state === 'install' || state === 'blocked') return <Link to="/app" className={className}><Bell size={16} aria-hidden="true" />{state === 'blocked' ? 'Alerts blocked' : 'Get alerts'}</Link>;
  if (state === 'on') return <Link to="/app" className={className}><BellRing size={16} aria-hidden="true" />Alerts on</Link>;
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => void run(() => turnOn(want))}><Bell size={16} aria-hidden="true" />{busy ? 'One moment…' : 'Alert me'}</button>
      {error && <p className="note bad" role="alert">{error}</p>}
    </>
  );
}

/** Which batches and which roles to be told about. */
function AlertChoice() {
  const { batches, software } = useChoice();
  const flip = (b: number) => setChoice({ software, batches: batches.includes(b) ? batches.filter((x) => x !== b) : [...batches, b] });
  const chip = (label: string, on: boolean, pick: () => void, spoken?: string) => <button key={label} type="button" className="chip" aria-pressed={on} aria-label={spoken} onClick={pick}>{label}</button>;
  return (
    <div className="alertfor">
      <div role="group" aria-labelledby="alert-batches"><h3 id="alert-batches">Batches</h3><div className="chips">
        {[...new Set([...BATCHES, ...batches])].sort().map((b) => chip(String(b), batches.includes(b), () => flip(b)))}
        {chip('All', !batches.length, () => setChoice({ software, batches: [] }), 'Every batch')}
      </div></div>
      <div role="group" aria-labelledby="alert-roles"><h3 id="alert-roles">Roles</h3><div className="chips">
        {chip('Software only', software, () => setChoice({ batches, software: true }))}
        {chip('All roles', !software, () => setChoice({ batches, software: false }))}
      </div></div>
      <p className="quiet">If a role does not state its batch, or its type is not clear, you still get it.</p>
    </div>
  );
}

/** For the app page: whether alerts are on, a test, and the switch to turn them off. */
export function AlertSettings() {
  const state = useAlerts();
  const want = useChoice();
  const { busy, error, run } = useAction();
  const [sent, setSent] = useState(false);
  if (state !== 'on') return <><AlertChoice /><div className="actions"><AlertButton className="btn solid" /></div></>;
  return (
    <>
      <p role="status"><b>Alerts are on</b> for this device.</p>
      <AlertChoice />
      <div className="actions">
        <button type="button" className="btn solid" disabled={busy} onClick={() => void run(async () => { setSent(false); await testAlert(want); setSent(true); })}><BellRing size={16} aria-hidden="true" />{busy ? 'One moment…' : 'Send a test alert'}</button>
        <button type="button" className="btn" disabled={busy} onClick={() => void run(turnOff)}>Turn alerts off</button>
      </div>
      {error && <p className="note bad" role="alert">{error}</p>}
      {sent && <div className="note" role="status"><p><b>Sent.</b> It should appear within a few seconds. If it does not, your phone is holding it back:</p><ul><li>Open your phone’s Settings, then Apps, then Internify or Chrome, and allow notifications.</li><li>In the same place, set battery use to Unrestricted or allow background activity.</li><li>Check that Do Not Disturb is off.</li></ul></div>}
    </>
  );
}
