import type { Items, Tracked } from './tracker';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const INDIA = 5.5 * HOUR;
/** A clock time, in India, some days from the day `t` falls on. */
const onDay = (t: number, days: number, hour: number) => (Math.floor((t + INDIA) / DAY) + days) * DAY + hour * HOUR - INDIA;

export interface Reminder { id: string; kind: 'closes-tomorrow' | 'closes-today' | 'follow-up' | 'interview-tomorrow' | 'interview-today'; title: string; company: string; due: string; at: string; until: string }

/** The moments worth a message: the day before, the morning itself, and two quiet weeks. */
function forItem(item: Tracked): Reminder[] {
  if (item.ended) return [];
  const make = (kind: Reminder['kind'], due: number, at: number, until: number): Reminder =>
    ({ id: item.id, kind, title: item.title.slice(0, 200), company: item.company.slice(0, 120), due: new Date(due).toISOString(), at: new Date(at).toISOString(), until: new Date(until).toISOString() });
  const around = (what: 'closes' | 'interview', due: number, known: number) => [
    make(`${what}-tomorrow`, due, onDay(due, -1, 10), onDay(due, 0, 0)),
    make(`${what}-today`, due, onDay(due, 0, 8), due),
    // Someone who saves a role at noon that closes tomorrow has just seen the date.
  ].filter((r) => Date.parse(r.at) > known && r.until > r.at);
  const reached = Date.parse(item.at);
  // A deadline at midnight belongs to the day that ends then.
  if (item.stage === 'saved' && item.deadline) return around('closes', Date.parse(item.deadline) - 60_000, reached);
  if (item.stage === 'applied') { const at = onDay(reached, 14, 10); return [make('follow-up', at, at, at + 4 * DAY)]; }
  if (item.stage === 'interview' && item.meet) return around('interview', Date.parse(item.meet), Date.parse(item.edited ?? item.at));
  return [];
}

/** Everything still to come, soonest first. */
export function remindersFor(items: Items, now: number) {
  return Object.values(items).flatMap((item) => { try { return forItem(item); } catch { return []; /* a date nobody can read */ } })
    .filter((r) => Date.parse(r.until) > now && Date.parse(r.at) < now + 390 * DAY)
    .sort((a, b) => a.at.localeCompare(b.at)).slice(0, 120);
}
