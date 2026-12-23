import { useSyncExternalStore } from 'react';
import { getJson, post } from './api';
import { useBatch } from './batch';
import { isApple, isInstalled } from './device';
import type { Reminder } from './reminders';
import { say } from './snack';
import { createStore } from './store';

export type AlertState = 'off' | 'on' | 'blocked' | 'install' | 'none';

const KEY = 'internify:alerts';
const DAY = 86_400_000;
const able = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const saved = (): { at: number; for?: string } | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const TOLD = 'internify:reminders';
const keep = (v: { at: number; for?: string } | null) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* storage is blocked */ } };

/** What to be told about. No batches means every batch. */
export interface Choice { batches: number[]; software: boolean }
/** Until batches are picked for alerts, they follow the batch picked on the first page. */
const choice = createStore<{ batches: number[] | null; software: boolean }>('internify:alert-choice', { batches: null, software: false },
  (v): v is { batches: number[] | null; software: boolean } => {
    const c = v as { batches?: unknown; software?: unknown } | null;
    return typeof c?.software === 'boolean' && (c.batches === null || (Array.isArray(c.batches) && c.batches.every((b) => Number.isInteger(b))));
  });
export function useChoice(): Choice {
  const batch = useBatch();
  const { batches, software } = choice.use();
  return { batches: batches ?? (batch === 'all' ? [] : [batch]), software };
}
export const setChoice = (c: Choice) => choice.set({ ...c, batches: [...c.batches].sort() });

function read(): AlertState {
  // An iPhone allows alerts only once the app is on the home screen.
  if (!able) return isApple && !isInstalled() ? 'install' : 'none';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && saved() ? 'on' : 'off';
}

let state = read();
const listeners = new Set<() => void>();
const refresh = () => { state = read(); listeners.forEach((fn) => fn()); };
export const useAlerts = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => state);

const same = (a: ArrayBuffer | null, key: string) => a !== null && btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === key;

async function signUp(want: Choice) {
  const { key } = await getJson<{ key: string | null }>('/api/push');
  if (!key) throw new Error('Alerts are not switched on yet. Try again later.');
  const { pushManager } = await navigator.serviceWorker.ready;
  let sub = await pushManager.getSubscription();
  if (sub && !same(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
  sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await post('/api/push?op=save', { ...sub.toJSON(), ...want });
  keep({ at: Date.now(), for: JSON.stringify(want) });
}

export async function turnOn(want: Choice) {
  if (!(await navigator.serviceWorker?.getRegistration())) throw new Error('This browser did not let the app start its alerts. Try Chrome or Edge.');
  const answer = await Notification.requestPermission();
  if (answer !== 'granted') { refresh(); throw new Error(answer === 'denied' ? 'Alerts are blocked for this site. Allow notifications in your browser’s site settings.' : 'Alerts stay off until you allow notifications.'); }
  try { await signUp(want); } finally { refresh(); }
  // One message straight away, so the student sees what an alert looks like and that it arrives.
  await testAlert(want).catch(() => { /* the alerts themselves are on */ });
}

/** Asks the server to send one alert to this device now. */
export async function testAlert(want: Choice) {
  await signUp(want);
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  await post('/api/push?op=test', { endpoint: sub?.endpoint });
}

export async function turnOff() {
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  keep(null);
  refresh();
  if (!sub) return;
  await post('/api/push?op=drop', { endpoint: sub.endpoint }).catch(() => { /* ending it in the browser is enough */ });
  await sub.unsubscribe();
}

let soon = 0;
/** Follows a change of choice, and signs up again each day or when the browser has dropped the sign-up, so "on" is always true. */
export function keepAlerts(want: Choice) {
  // A few quick taps become one request.
  window.clearTimeout(soon);
  soon = window.setTimeout(() => void renew(want), 500);
}
async function renew(want: Choice) {
  const now = saved();
  if (state !== 'on' || !now) return;
  const changed = now.for !== undefined && now.for !== JSON.stringify(want);
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub && now.for === JSON.stringify(want) && Date.now() - now.at < DAY) return;
    await signUp(want);
    if (changed) say('Your alert choices are saved');
  } catch {
    // Tried again next time the app opens.
    if (changed) say('Your alert choices could not be saved. Check your connection.');
  }
}

/** Gives this device's reminders to the server, only when they differ from the last time. */
export async function sendReminders(list: Reminder[]) {
  if (state !== 'on') return;
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
  if (!sub) return;
  const now = JSON.stringify([sub.endpoint, list]);
  try { if (localStorage.getItem(TOLD) === now) return; } catch { return; }
  try {
    await post('/api/push?op=remind', { endpoint: sub.endpoint, list });
    localStorage.setItem(TOLD, now);
  } catch {
    // The server may have forgotten this device: sign up again the next time the app opens.
    const kept = saved();
    if (kept && navigator.onLine) keep({ ...kept, at: 0 });
  }
}
