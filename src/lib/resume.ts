import { createStore } from './store';

/** The student's resume as text. It stays on this device, and is sent only for a check they start. */
export interface Resume { text: string; at: string }
export interface Fit {
  verdict: 'strong' | 'possible' | 'stretch';
  summary: string;
  eligibility: string | null;
  matches: { need: string; quote: string }[];
  gaps: { need: string; must: boolean; step: string }[];
  tips: string[];
}
export interface SavedFit { fit: Fit; at: string }

export const MIN_RESUME = 200;
export const MAX_RESUME = 20_000;
const MAX_FILE = 5_000_000;
const MAX_PAGES = 6;
const KEEP = 40;

const isText = (v: unknown): v is string => typeof v === 'string';
const isFit = (v: unknown): v is SavedFit => {
  const s = v as SavedFit;
  const f = s?.fit;
  return isText(s?.at) && ['strong', 'possible', 'stretch'].includes(f?.verdict) && isText(f.summary) && (f.eligibility === null || isText(f.eligibility)) &&
    Array.isArray(f.matches) && f.matches.every((m) => isText(m?.need) && isText(m.quote)) &&
    Array.isArray(f.gaps) && f.gaps.every((g) => isText(g?.need) && isText(g.step)) && Array.isArray(f.tips) && f.tips.every(isText);
};
const resume = createStore<Resume | null>('internify:resume', null, (v): v is Resume | null => v === null || (isText((v as Resume)?.text) && isText((v as Resume).at)));
const fits = createStore<Record<string, SavedFit>>('internify:fits', {}, (v): v is Record<string, SavedFit> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(isFit));

export const useResume = resume.use;
export const useFits = fits.use;
export const saveResume = (text: string) => resume.set({ text, at: new Date().toISOString() });
export const saveFit = (id: string, fit: Fit) =>
  fits.set(Object.fromEntries([[id, { fit, at: new Date().toISOString() }], ...Object.entries(fits.get()).filter(([k]) => k !== id).sort(([, a], [, b]) => b.at.localeCompare(a.at))].slice(0, KEEP)));
export function forgetResume() {
  resume.set(null);
  fits.set({});
}

/** The same two things the server removes, so the student sees what is sent. Written without lookbehind, which older iPhones cannot read. */
export const withoutContacts = (s: string) => s
  .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '')
  .replace(/(^|[^\w.])(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)\d{3}[\s-]?\d{2,4}(?![\w.%])/g, (m, before: string) => (m.replace(/\D/g, '').length >= 10 ? before : m));

/** Reads the text of a PDF on this device. The file itself is never sent anywhere. */
export async function readPdf(file: File): Promise<string> {
  if (file.size > MAX_FILE) throw new Error('That file is larger than 5 MB. Use a smaller PDF, or paste the text.');
  const [pdf, { default: Worker }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')]);
  const port = new Worker();
  pdf.GlobalWorkerOptions.workerPort = port;
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), disableFontFace: true, useSystemFonts: false });
  try {
    const doc = await task.promise;
    let out = '';
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n += 1) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      for (const i of items) if ('str' in i) out += i.str + (i.hasEOL ? '\n' : '');
      out += '\n';
    }
    const text = out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length < MIN_RESUME) throw new Error('There is almost no text in that PDF, so it may be a picture. Paste your resume text below.');
    // Lines such as "email | phone | city" leave bare dividers behind.
    return withoutContacts(text).replace(/ *\|[ |]*/g, ' | ').replace(/^ \| | \| $/gm, '').slice(0, MAX_RESUME);
  } catch (err) {
    if (err instanceof Error && err.name === 'PasswordException') throw new Error('That PDF has a password. Save a copy without one, or paste the text.');
    if (err instanceof Error && /PDF|text/.test(err.message) && err.name === 'Error') throw err;
    throw new Error('We could not read that file. Try another PDF, or paste the text.');
  } finally {
    await task.destroy().catch(() => { /* already closed */ });
    port.terminate();
  }
}
