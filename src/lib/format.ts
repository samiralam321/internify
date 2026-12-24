import { useEffect, useState } from 'react';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const dayNumber = (t: number) => Math.floor((t + 5.5 * HOUR) / DAY);
/** Whole calendar days between two moments, counted in Indian time. */
export const daysApart = (iso: string, now: number) => dayNumber(now) - dayNumber(Date.parse(iso));

export function ago(iso: string, now: number): string {
  const d = Math.max(0, now - Date.parse(iso));
  if (d < MIN) return 'just now';
  if (d < HOUR) return `${Math.floor(d / MIN)} min ago`;
  const days = daysApart(iso, now);
  if (days === 0 || d < 12 * HOUR) return `${Math.floor(d / HOUR)}h ago`;
  if (days === 1) return 'yesterday';
  if (days < 14) return `${days} days ago`;
  return `${Math.floor(d / (7 * DAY))} weeks ago`;
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

/** "Closes today", "Closes in 3 days", "Closes 29 Jan" */
export function closes(iso: string, now: number): string {
  const days = Math.ceil((Date.parse(iso) - now - MIN) / DAY);
  if (days <= 1) return 'Closes today';
  if (days <= 10) return `Closes in ${days} days`;
  return `Closes ${shortDate(iso)}`;
}

/** "today", "tomorrow", "on Fri, 2 Jan", in the person's own time. */
export function nearDay(iso: string, now: number) {
  const days = Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `on ${new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`;
}
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

export const short = (year: number) => `’${String(year).slice(-2)}`;

/** Ticks so relative times stay true while the page is open. */
export function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // A page that was kept ready in the background catches up when it is shown again.
    setNow((was) => (Date.now() - was > every ? Date.now() : was));
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
