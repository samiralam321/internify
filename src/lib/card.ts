import { tileFor } from '../../server/tiles.js';
import type { LiveRole } from '../types/live';
import { hueOf, type Batch } from './batch';
import { shortDate } from './format';
import { KIND } from './role';

/** Everything a shared picture says. It is drawn on the device, so nothing is sent anywhere. */
export interface Card {
  title: string; name: string; over: string; logo: string | null;
  /** Shown when there is no logo. */
  mark: string;
  /** The big stitched number, as on the home page. */
  patch: string | null;
  /** Whose colour the picture wears. */
  hue: string;
  facts: [string, string][]; text: string; url: string; file: string;
}

/** The same letters as on the site. */
function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}
const two = (year: number) => String(year).slice(-2);

export function roleCard(role: LiveRole, batch: Batch): Card {
  const url = `${window.location.origin}/r/${role.id}`;
  const { batches: b } = role;
  const last = b.at(-1) as number;
  const inRow = b.length > 2 && last - b[0] === b.length - 1;
  const who = role.openToAll ? 'Any batch' : inRow ? `${b[0]} to ${last}` : b.join(', ');
  const facts: [string, string][] = [];
  if (role.pay) facts.push(['Pay', role.pay]);
  if (who) facts.push(['Batch', who]);
  if (role.deadline) facts.push(['Last date', shortDate(role.deadline)]);
  const place = role.location ?? (role.remote ? 'Remote' : null);
  const text = [`${role.title}${role.company ? ` at ${role.company}` : ''}`, [...facts, ...(place ? [['Place', place]] : [])].map(([k, v]) => `${k}: ${v}`).join('\n'), url].filter(Boolean).join('\n\n');
  if (role.official && facts.length < 3) facts.push(['Apply on', 'Official page']);
  return {
    title: role.title, name: role.company ?? KIND[role.kind], over: [role.company && KIND[role.kind], place].filter(Boolean).join(' · '), logo: role.logo ?? tileFor(role.companySlug), mark: initials(role.company ?? role.title),
    patch: role.openToAll ? 'ALL' : !b.length ? null : b.length === 1 ? two(b[0]) : b.length === 2 || inRow ? `${two(b[0])}${b.length === 2 ? '/' : '–'}${two(last)}` : `${two(b[0])}+`,
    // The job's own batch, not that of whoever shares it.
    hue: hueOf(b.length && !(batch !== 'all' && b.includes(batch)) ? b[0] : batch),
    facts, url, text, file: 'internify-role.png',
  };
}

export function batchCard(batch: Batch, roles: number): Card {
  const url = batch === 'all' ? window.location.origin : `${window.location.origin}/b/${batch}`;
  return {
    title: `${roles} roles open now`, name: 'Internify', over: batch === 'all' ? 'For students of every batch' : `For the batch of ${batch}`, logo: null, mark: 'I°',
    patch: batch === 'all' ? 'ALL' : two(batch), hue: hueOf(batch), facts: [['Cost', 'Free'], ['Sign-up', 'Not needed'], ['New jobs', 'Every day']],
    url, text: `${roles} internships and jobs open for ${batch === 'all' ? 'students of every batch' : `the ${batch} batch`}\n\n${url}`, file: 'internify-batch.png',
  };
}

const picture = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = src;
});

/** Four by five fills the most of a phone in chats and feeds. */
const [W, H] = [1080, 1350];
const EDGE = 72;
const PANEL = 868;
const ROW = 98;
const INK = '#12131a';
const DISPLAY = '"Anybody Variable", "Hanken Grotesk Variable", sans-serif';
const BODY = '"Hanken Grotesk Variable", system-ui, sans-serif';

/** Breaks words into lines that fit, and ends the last one with … when there is more. */
function wrap(c: CanvasRenderingContext2D, text: string, width: number, most: number) {
  const lines: string[] = [];
  let line = '';
  // A dash stays with the word before it, never alone on a line.
  for (const word of text.trim().replace(/\s+([-–—|&+])\s+/g, '\u00a0$1 ').split(/[ \t\n]+/)) {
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

/** The colour of a batch, read from the styles so both always agree. */
function colourOf(hue: string) {
  const probe = document.createElement('i');
  probe.dataset.hue = hue;
  document.body.append(probe);
  const colour = getComputedStyle(probe).getPropertyValue('--batch').trim();
  probe.remove();
  return colour || '#ffc629';
}

/** The largest size at which the title fits whole. Few words become a poster, many stay readable. */
function fitTitle(c: CanvasRenderingContext2D, title: string, width: number, height: number) {
  for (let size = 232; ; size -= 4) {
    c.font = `800 ${size}px ${DISPLAY}`;
    const lines = wrap(c, title, width, 99);
    const whole = lines.every((l) => !l.endsWith('…')) || title.includes('…');
    if (size <= 68) return { size, lines: wrap(c, title, width, 6) };
    if (whole && lines.length <= (size > 100 ? 3 : 5) && lines.length * size * 1.02 <= height) return { size, lines };
  }
}

/** Varsity numerals: an outline, a felt layer and the face, stitched along the edge. The same as Numerals.tsx. */
function drawPatch(c: CanvasRenderingContext2D, text: string, colour: string) {
  c.save();
  // Two years stand narrower, so they stay nearly as tall.
  const font = (size: number) => { c.font = `900 ${text.length > 3 ? 'extra-condensed ' : ''}${size}px ${DISPLAY}`; };
  font(400);
  const size = Math.min(400, Math.floor((400 * 500) / c.measureText(text).width));
  font(size);
  const k = size / 380;
  const wide = c.measureText(text).width;
  const { actualBoundingBoxAscent: up } = c.measureText('8');
  const middle = W - EDGE - 14 - wide / 2;
  c.translate(middle, PANEL + 18);
  c.rotate(-0.06);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  const y = up / 2;
  const layer = (line: number, colour: string) => { c.lineWidth = line; c.strokeStyle = colour; c.strokeText(text, 0, y); };
  layer(44 * k, INK);
  layer(28 * k, '#ffffff');
  c.setLineDash([2, 9 * k]);
  layer(17 * k, 'rgb(18 19 26 / 0.5)');
  c.setLineDash([]);
  layer(9 * k, INK);
  c.fillStyle = colour; c.fillText(text, 0, y);
  c.restore();
  return wide + 60;
}

export async function draw(card: Card): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  const [logo] = await Promise.all([card.logo ? picture(card.logo) : null, document.fonts.load(`800 60px ${DISPLAY}`), document.fonts.load(`600 40px ${BODY}`)]);
  const colour = colourOf(card.hue);
  // With no number to carry, the dark part is only as tall as its facts.
  const floor = card.patch ? PANEL : PANEL + (3 - Math.min(3, card.facts.length)) * ROW;
  c.fillStyle = colour; c.fillRect(0, 0, W, H);
  c.fillStyle = INK; c.fillRect(0, floor, W, H - floor);

  // The company, as on the site: its logo, or initials when we are not sure of one.
  const tile = 128;
  c.save();
  c.beginPath(); c.roundRect(EDGE, EDGE, tile, tile, 30); c.fillStyle = '#ffffff'; c.fill(); c.clip();
  if (logo?.width) {
    c.imageSmoothingQuality = 'high';
    const k = tile / Math.max(logo.width, logo.height);
    c.drawImage(logo, EDGE + (tile - logo.width * k) / 2, EDGE + (tile - logo.height * k) / 2, logo.width * k, logo.height * k);
  } else {
    c.fillStyle = INK; c.font = `800 ${card.mark === 'I°' ? 80 : 52}px ${DISPLAY}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(card.mark, EDGE + tile / 2, EDGE + tile / 2 + 4);
  }
  c.restore();
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = INK;
  const beside = EDGE + tile + 32;
  c.font = `750 50px ${BODY}`; c.fillText(clip(c, card.name, W - EDGE - beside), beside, card.over ? 128 : 153);
  if (card.over) { c.font = `550 36px ${BODY}`; c.fillText(clip(c, card.over, W - EDGE - beside), beside, 180); }

  const height = card.patch ? 470 : floor - 308;
  const { size, lines } = fitTitle(c, card.title, W - EDGE * 2, height);
  // A short title sits a little lower, so the space around it looks meant.
  const top = 262 + Math.max(0, height - lines.length * size * 1.02) * 0.35;
  lines.forEach((l, i) => c.fillText(l, EDGE - size * 0.03, top + size * (0.8 + 1.02 * i)));

  const taken = card.patch ? drawPatch(c, card.patch, colour) : 0;

  const room = W - EDGE * 2 - taken;
  card.facts.slice(0, 3).forEach(([k, v], i) => {
    const top = floor + 44 + i * ROW;
    c.fillStyle = '#b3b6c2'; c.font = `500 28px ${BODY}`; c.fillText(k, EDGE, top + 24);
    c.fillStyle = '#ffffff';
    let big = taken ? 44 : 48;
    const font = () => { c.font = `700 ${big}px ${BODY}`; };
    font();
    while (big > 32 && c.measureText(v).width > room) { big -= 2; font(); }
    if (c.measureText(v).width <= room) { c.fillText(v, EDGE, top + 32 + big * 0.86); return; }
    big = 28; font();
    wrap(c, v, room, 2).forEach((l, n) => c.fillText(l, EDGE, top + 54 + n * 31));
  });

  c.fillStyle = colour;
  c.font = `800 50px ${DISPLAY}`; c.fillText('Internify°', EDGE, H - 60);
  c.fillStyle = '#ffffff'; c.font = `600 32px ${BODY}`; c.textAlign = 'right'; c.fillText(new URL(card.url).host, W - EDGE, H - 62);
  return new Promise((done, fail) => { canvas.toBlob((b) => (b ? done(b) : fail(new Error('The picture could not be made.'))), 'image/png'); });
}
