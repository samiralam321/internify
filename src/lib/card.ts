import { tileFor } from '../../server/tiles.js';
import type { LiveRole } from '../types/live';
import type { Batch } from './batch';
import { shortDate } from './format';
import { KIND } from './role';

/** Everything a shared picture says. It is drawn on the device, so nothing is sent anywhere. */
export interface Card { title: string; over: string; name: string; logo: string | null; facts: [string, string][]; text: string; url: string; file: string }

export function roleCard(role: LiveRole): Card {
  const url = `${window.location.origin}/r/${role.id}`;
  const facts: [string, string][] = [];
  if (role.pay) facts.push(['Pay', role.pay]);
  if (role.batches.length || role.openToAll) facts.push(['Batch', role.openToAll ? 'Any batch' : role.batches.length > 3 ? `${role.batches[0]} to ${role.batches.at(-1)}` : role.batches.join(', ')]);
  if (role.deadline) facts.push(['Last date', shortDate(role.deadline)]);
  if (role.location) facts.push(['Place', role.location]);
  if (role.official && facts.length < 4) facts.push(['Apply on', 'Official page']);
  const name = role.company ?? 'Internify';
  return {
    title: role.title, over: KIND[role.kind], name, logo: role.logo ?? tileFor(role.companySlug), facts, url, file: 'internify-role.png',
    text: [`${role.title}${role.company ? ` at ${role.company}` : ''}`, facts.filter(([k]) => k !== 'Apply on').map(([k, v]) => `${k}: ${v}`).join('\n'), url].filter(Boolean).join('\n\n'),
  };
}

export function batchCard(batch: Batch, roles: number): Card {
  const url = batch === 'all' ? window.location.origin : `${window.location.origin}/b/${batch}`;
  const who = batch === 'all' ? 'students of every batch' : `the ${batch} batch`;
  const title = `${roles} internships and jobs open for ${who}`;
  return { title, over: 'Updated through the day', name: 'Internify', logo: '/icons/icon-192.png', facts: [['Cost', 'Free'], ['Sign-up', 'Not needed']], url, text: `${title}\n\n${url}`, file: 'internify-batch.png' };
}

const picture = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = src;
});

const S = 1080;
const DISPLAY = '"Anybody Variable", "Hanken Grotesk Variable", sans-serif';
const BODY = '"Hanken Grotesk Variable", system-ui, sans-serif';

/** Breaks words into lines that fit, and ends the last one with … when there is more. */
function wrap(c: CanvasRenderingContext2D, text: string, width: number, most: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (!line || c.measureText(next).width <= width) line = next; else { lines.push(line); line = word; }
  }
  lines.push(line);
  const cut = lines.slice(0, most).map((l) => clip(c, l, width));
  if (lines.length > most) cut[most - 1] = clip(c, `${cut[most - 1]}…`, width);
  return cut;
}
function clip(c: CanvasRenderingContext2D, text: string, width: number) {
  if (c.measureText(text).width <= width) return text;
  let s = text;
  while (s.length > 1 && c.measureText(`${s}…`).width > width) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

export async function draw(card: Card): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  const [logo] = await Promise.all([card.logo ? picture(card.logo) : null, document.fonts.load(`800 60px ${DISPLAY}`), document.fonts.load(`600 40px ${BODY}`)]);
  const ink = '#12131a';
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--batch').trim() || '#ffc629';
  c.fillRect(0, 0, S, S);
  c.fillStyle = '#ffffff';
  c.beginPath(); c.roundRect(56, 56, S - 112, 816, 48); c.fill();

  const [x, wide] = [120, S - 240];
  // The company, as on the site: its logo, or initials when we are not sure of one.
  c.save();
  c.beginPath(); c.roundRect(x, 120, 136, 136, 28); c.clip();
  if (logo && logo.width) {
    c.fillStyle = '#ffffff'; c.fillRect(x, 120, 136, 136);
    const k = Math.min(136 / logo.width, 136 / logo.height);
    c.drawImage(logo, x + (136 - logo.width * k) / 2, 120 + (136 - logo.height * k) / 2, logo.width * k, logo.height * k);
  } else {
    c.fillStyle = '#eceef3'; c.fillRect(x, 120, 136, 136);
    c.fillStyle = ink; c.font = `800 56px ${DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(card.name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase(), x + 68, 192);
  }
  c.restore();
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillStyle = ink; c.font = `700 46px ${BODY}`; c.fillText(clip(c, card.name, wide - 172), x + 172, 182);
  c.fillStyle = '#4b4e5b'; c.font = `500 34px ${BODY}`; c.fillText(clip(c, card.over, wide - 172), x + 172, 232);

  c.fillStyle = ink;
  let size = 84;
  let lines: string[];
  do { c.font = `800 ${size}px ${DISPLAY}`; lines = wrap(c, card.title, wide, 9); size -= 6; } while (lines.length > 3 && size >= 52);
  if (lines.length > 4) lines = wrap(c, card.title, wide, 4);
  const step = (size + 6) * 1.12;
  lines.forEach((l, i) => c.fillText(l, x, 300 + step * (i + 0.85)));

  // Up to four facts in two columns, standing on the bottom of the card.
  const facts = card.facts.slice(0, 4);
  const rows = Math.ceil(facts.length / 2);
  facts.forEach(([k, v], i) => {
    const left = x + (i % 2) * (wide / 2 + 16);
    const top = 852 - (rows - Math.floor(i / 2)) * 122;
    c.fillStyle = '#4b4e5b'; c.font = `500 30px ${BODY}`; c.fillText(k, left, top + 32);
    c.fillStyle = ink; c.font = `700 40px ${BODY}`; c.fillText(clip(c, v, wide / 2 - 16), left, top + 80);
  });

  c.fillStyle = ink;
  c.font = `800 52px ${DISPLAY}`; c.fillText('Internify°', 64, 976);
  c.font = `600 32px ${BODY}`; c.textAlign = 'right'; c.fillText(new URL(card.url).host, S - 64, 972);
  return new Promise((done, fail) => { canvas.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be made.'))), 'image/png'); });
}
