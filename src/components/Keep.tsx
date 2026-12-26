import { Bell, BellRing, CloudCheck, CloudOff, CloudUpload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { sendReminders, turnOn, useAlerts, useChoice } from '../lib/alerts';
import { useAction, useFeed, useReferrals } from '../lib/api';
import { signOut, startWithAccount, turnOffBackup, turnOnBackup, useBackup, useBackupKeeper } from '../lib/backup';
import { ago, useNow } from '../lib/format';
import { useMatchKeeper } from '../lib/match';
import { remindersFor } from '../lib/reminders';
import { Link } from '../lib/router';
import { say } from '../lib/snack';
import { learnDeadlines, useTracker } from '../lib/tracker';
import { SignIn } from './SignIn';

/** Works behind every page: last dates, reminders, the backup and how well each role fits. */
export function TrackerKeeper() {
  const { feed } = useFeed();
  const items = useTracker();
  const alerts = useAlerts();
  useBackupKeeper();
  useMatchKeeper();
  useEffect(() => { if (feed) learnDeadlines(feed.jobs); }, [feed, items]);
  useEffect(() => {
    if (alerts !== 'on') return;
    const t = setTimeout(() => void sendReminders(remindersFor(items, Date.now())), 2000);
    return () => clearTimeout(t);
  }, [alerts, items]);
  return null;
}

/** Offers reminders until they are on. */
export function Reminders() {
  const state = useAlerts();
  const want = useChoice();
  const { busy, error, run } = useAction();
  if (state === 'none') return null;
  const on = state === 'on';
  const start = () => run(async () => { await turnOn(want); say('Reminders are on'); });
  return (
    <section className="keep" aria-label="Reminders">
      {on ? <BellRing size={22} aria-hidden="true" /> : <Bell size={22} aria-hidden="true" />}
      <div>
        <h2>{on ? 'Reminders are on' : 'Never miss a last date'}</h2>
        <p>{on ? 'We tell this device before a saved role closes, before an interview, and when it is time to follow up.' : 'We can remind you before a saved role closes, before an interview, and when it is time to follow up. You also hear about new roles for your batch.'}</p>
        {error && <p className="note bad" role="alert">{error}</p>}
        {state === 'off' && <button type="button" className="btn small" disabled={busy} onClick={() => void start()}>{busy ? 'One moment…' : 'Turn on reminders'}</button>}
        {(state === 'install' || state === 'blocked') && <Link to="/app" className="btn small">{state === 'blocked' ? 'See how to allow them' : 'See how to get them'}</Link>}
      </div>
    </section>
  );
}

const HINT = 'We send a 6-digit code. There is no password, and we use the address only to find your tracker again.';

/** Keeps the tracker in an account, for people who want that. */
export function Backup({ empty = false }: { empty?: boolean }) {
  const { enabled, me, reload } = useReferrals();
  const backup = useBackup();
  const now = useNow();
  const { busy, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [sure, setSure] = useState(false);
  const start = (email: string) => run(async () => { await turnOnBackup(email); setAsking(false); say('Your tracker is backed up'); });

  if (!enabled) return empty ? null : <p className="kept">Kept on this device only. Clearing your browser data removes it.</p>;
  const problem = error && <p className="note bad" role="alert">{error}</p>;

  // This device holds a tracker that belongs to another account.
  if (me && backup && backup.owner !== me.email) return (
    <section className="keep" aria-label="Backup">
      <CloudOff size={22} aria-hidden="true" />
      <div>
        <h2>This tracker belongs to {backup.owner}</h2>
        <p>You are signed in as {me.email}.</p>
        {problem}
        <div className="actions">
          <button type="button" className="btn small" disabled={busy} onClick={() => void run(async () => { await startWithAccount(me.email); })}>Show my own tracker</button>
          <button type="button" className="btn small" disabled={busy} onClick={() => void start(me.email)}>Copy this one to my account</button>
        </div>
      </div>
    </section>
  );

  if (me && backup) return (
    <section className="keep" aria-label="Backup">
      {backup.error ? <CloudOff size={22} aria-hidden="true" /> : <CloudCheck size={22} aria-hidden="true" />}
      <div>
        <h2>{backup.error ? 'Your last changes are not backed up yet' : 'Your tracker is backed up'}</h2>
        <p>{backup.error ? `${backup.error} We keep trying.` : `Sign in as ${me.email} on any device to see it there.${backup.at ? ` Last saved ${ago(backup.at, now)}.` : ''}`}</p>
        {problem}
        {sure
          ? <><p>This deletes the copy in your account. Your tracker stays on this device.</p><div className="actions"><button type="button" className="btn small danger" disabled={busy} onClick={() => void run(async () => { await turnOffBackup(); setSure(false); await reload(); say('Backup is off and the copy is deleted'); })}>Delete the copy</button><button type="button" className="btn small" onClick={() => setSure(false)}>Keep it</button></div></>
          : <div className="actions"><SignOut /><button type="button" className="btn small" onClick={() => setSure(true)}>Turn off</button></div>}
      </div>
    </section>
  );

  const paused = Boolean(backup);
  return (
    <section className="keep" aria-label="Backup">
      {paused ? <CloudOff size={22} aria-hidden="true" /> : <CloudUpload size={22} aria-hidden="true" />}
      <div>
        <h2>{paused ? 'Backup is paused' : empty || me?.backup ? 'Have a tracker on another device?' : 'Keep your tracker safe'}</h2>
        <p>{paused ? `Your sign-in has ended. Sign in as ${backup?.owner} to go on.` : empty || me?.backup ? 'Sign in with the same email and it appears here.' : 'It is on this device only, so clearing your browser data removes it. Back it up and see it on your phone and computer.'}</p>
        {problem}
        {asking && !me
          ? <div className="panel"><SignIn hint={HINT} onDone={async (who) => { if (!backup || backup.owner === who.email) await turnOnBackup(who.email); setAsking(false); say('Your tracker is backed up'); }} /></div>
          : <button type="button" className="btn small" disabled={busy} onClick={() => { if (me) void start(me.email); else setAsking(true); }}>{busy ? 'One moment…' : paused ? 'Sign in' : empty || me?.backup ? (me ? 'Bring it here' : 'Sign in') : 'Back it up'}</button>}
      </div>
    </section>
  );
}

function SignOut() {
  const { reload } = useReferrals();
  const { busy, run } = useAction();
  return <button type="button" className="btn small" disabled={busy} onClick={() => void run(async () => { await signOut(); await reload(); })}>Sign out</button>;
}
