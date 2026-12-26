import { forgetDrafts } from './place';
import { useEffect } from 'react';
import { merge } from '../../server/merge.js';
import { act, message, useReferrals } from './api';
import { forgetResume } from './resume';
import { say } from './snack';
import { createStore } from './store';
import { copyOf, replaceAll, useGone, useTracker, type Gone, type Items } from './tracker';

/** Set while this device keeps its tracker in an account. */
interface Backup { owner: string; at: string | null; error: string | null }
const store = createStore<Backup | null>('internify:backup', null, (v): v is Backup | null => v === null || typeof (v as Backup)?.owner === 'string');
export const useBackup = store.use;

type Copy = { items: Items; gone: Gone };
const mark = ({ items, gone }: Copy) => JSON.stringify([items, gone].map((o) => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))));
/** The tracker as it was after the last exchange, to see whether anything is new. */
let agreed: string | null = null;
let busy: Promise<void> | null = null;
let triedAt = 0;

async function exchange(owner: string, start: boolean) {
  triedAt = Date.now();
  const sent = copyOf();
  try {
    const answer = await act<Copy | { off: true }>('tracker.sync', { ...sent, start });
    if (!start && store.get()?.owner !== owner) return; // turned off meanwhile
    if ('off' in answer) {
      store.set(null);
      say('Backup was turned off on another device');
      return;
    }
    // Something may have changed on this device while the answer was on its way.
    const now = copyOf();
    const joined = merge(answer, now);
    if (mark(joined) !== mark(now)) replaceAll(joined);
    agreed = mark(now) === mark(sent) ? mark(joined) : mark(answer);
    store.set({ owner, at: new Date().toISOString(), error: null });
  } catch (err) {
    const kept = store.get();
    if (kept && !start) store.set({ ...kept, error: message(err) });
    throw err;
  }
}

/** One exchange at a time; a second call waits for its turn. */
function sync(owner: string, start = false) {
  const run = (busy ?? Promise.resolve()).catch(() => { /* told where it happened */ }).then(() => exchange(owner, start));
  busy = run;
  return run;
}

export const turnOnBackup = (owner: string) => sync(owner, true);
export async function turnOffBackup() {
  await act('tracker.off');
  store.set(null);
  agreed = null;
}
/** Leaves only what the account itself holds, for a device that had someone else's tracker. */
export async function startWithAccount(owner: string) {
  const own = await act<Copy>('tracker.sync', { items: {}, gone: {}, start: true });
  replaceAll(own);
  agreed = mark(own);
  store.set({ owner, at: new Date().toISOString(), error: null });
}
export const forgetBackup = () => { store.set(null); agreed = null; };

/** Signs out. The resume and a backed-up tracker leave this device too, so the next person does not find it. */
export async function signOut(everywhere = false) {
  const kept = store.get();
  let safe = false;
  if (kept) try { await sync(kept.owner); safe = store.get() !== null; } catch { /* it stays on the device */ }
  await act(everywhere ? 'logout.all' : 'logout');
  forgetResume();
  forgetDrafts('');
  if (!kept) return;
  if (safe) { forgetBackup(); replaceAll({ items: {}, gone: {} }); say('Signed out. Your tracker is safe in your account.'); } else say('Signed out. Your tracker is still on this device.');
}

/** Keeps the account's copy up to date: at once when the app opens, then after each change. */
export function useBackupKeeper() {
  const { me } = useReferrals();
  const backup = store.use();
  const items = useTracker();
  const gone = useGone();
  const owner = me && backup?.owner === me.email ? me.email : null;
  useEffect(() => {
    if (!owner || mark({ items, gone }) === agreed) return;
    const t = setTimeout(() => { void sync(owner).catch(() => { /* shown on the tracker, and tried again below */ }); }, agreed === null ? 0 : 1500);
    return () => clearTimeout(t);
  }, [owner, items, gone]);
  useEffect(() => {
    if (!owner) return;
    const again = () => { if (!document.hidden && navigator.onLine && Date.now() - triedAt > 30_000) void sync(owner).catch(() => { /* as above */ }); };
    const online = () => { triedAt = 0; again(); };
    const timer = setInterval(() => { if (store.get()?.error) again(); }, 60_000);
    document.addEventListener('visibilitychange', again);
    window.addEventListener('online', online);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', again); window.removeEventListener('online', online); };
  }, [owner]);
}
