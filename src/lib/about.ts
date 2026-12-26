import { useEffect, useState } from 'react';
import type { About } from '../types/live';
import { getJson, post } from './api';
import { createStore } from './store';

const FRESH = 5 * 60_000;
const known = new Map<string, { at: number; about: About }>();

/** What else is known about a role. It is a bonus, so nothing is shown when it cannot be read. */
export function useAbout(id: string): About | null {
  const [got, setGot] = useState<{ id: string; about: About } | null>(null);
  useEffect(() => {
    const kept = known.get(id);
    if (kept && Date.now() - kept.at < FRESH) return undefined;
    let current = true;
    getJson<About>(`/api/role?id=${encodeURIComponent(id)}`).then((about) => {
      known.set(id, { at: Date.now(), about });
      if (current) setGot({ id, about });
    }, () => { /* the role itself is still shown */ });
    return () => { current = false; };
  }, [id]);
  return got?.id === id ? got.about : known.get(id)?.about ?? null;
}

/** A random number for this device, made when something is first sent. It says nothing about the person. */
function device() {
  const KEY = 'internify:device';
  let id: string | null = null;
  try { id = localStorage.getItem(KEY); } catch { /* storage is blocked */ }
  if (!id) {
    id = crypto.randomUUID();
    try { localStorage.setItem(KEY, id); } catch { /* used once */ }
  }
  return id;
}

export const report = (id: string, kind: 'closed' | 'fake') => post('/api/role?op=flag', { id, kind, device: device() });

export type Heard = 'call' | 'no' | 'none';
const isMap = (v: unknown): v is Record<string, string> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'string');
/** Roles we asked about: "done", or the time we last heard "nothing yet". */
const heard = createStore<Record<string, string>>('internify:heard', {}, isMap);
export const useHeard = heard.use;
/** Remembers the answer here, and sends it without a name unless the student said no. */
export function tell(id: string, answer: Heard | null) {
  heard.set({ ...heard.get(), [id]: answer === 'none' ? new Date().toISOString() : 'done' });
  // Not worth interrupting anyone when it does not arrive.
  if (answer) void post('/api/role?op=reply', { id, answer, device: device() }).catch(() => {});
}

/** Topics ticked off, by role. */
const revised = createStore<Record<string, string[]>>('internify:ready', {}, (v): v is Record<string, string[]> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => Array.isArray(x) && x.every((t) => typeof t === 'string')));
export const useRevised = revised.use;
export function toggleRevised(id: string, topic: string) {
  const { [id]: mine = [], ...rest } = revised.get();
  const next = mine.includes(topic) ? mine.filter((t) => t !== topic) : [...mine, topic];
  revised.set(Object.fromEntries([...Object.entries(rest), [id, next] as const].slice(-60)));
}
