import type { Fit, Job } from '../../shared/fit.js';
import { getJson } from './api';
import { createStore } from './store';

/** The student's resume as text. It stays on this device, and is sent only for an AI check they start. */
export interface Resume { text: string; at: string }

export const MIN_RESUME = 200;
export const MAX_RESUME = 20_000;
export const MIN_JOB = 200;
const MAX_FILE = 5_000_000;
const MAX_PAGES = 6;

const isText = (v: unknown): v is string => typeof v === 'string';
const isFit = (v: unknown): v is Fit => {
  const f = v as Fit;
  return ['strong', 'possible', 'stretch'].includes(f?.verdict) && isText(f.summary) && Array.isArray(f.warnings) && f.warnings.every(isText) && Array.isArray(f.tips) && f.tips.every(isText) &&
    Array.isArray(f.matches) && f.matches.every((m) => isText(m?.need) && isText(m.quote)) && Array.isArray(f.gaps) && f.gaps.every((g) => isText(g?.need) && isText(g.step));
};
const resume = createStore<Resume | null>('internify:resume', null, (v): v is Resume | null => v === null || (typeof (v as Resume)?.text === 'string' && typeof (v as Resume).at === 'string'));
export const useResume = resume.use;
/** Answers from the AI for this resume, by role. A day has only a few checks, so they are kept. */
const answers = createStore<Record<string, Fit>>('internify:ai', {}, (v): v is Record<string, Fit> => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(isFit));
export const useAnswers = answers.use;
export const saveAnswer = (id: string, fit: Fit) => answers.set(Object.fromEntries([...Object.entries(answers.get()).filter(([k]) => k !== id), [id, fit]].slice(-30)));
export function saveResume(text: string) {
  resume.set({ text, at: new Date().toISOString() });
  answers.set({});
}
export function forgetResume() {
  resume.set(null);
  answers.set({});
}

/** What each role asks for, kept until the page is closed. Null: its page cannot be read. */
const jobs = new Map<string, Job | null>();
const pasted = new Map<string, string>();
export function keepJob(id: string, job: Job, text: string) {
  jobs.set(id, job);
  pasted.set(id, text);
}
/** The description the student pasted for this role, if any. */
export const pastedJob = (id: string) => pasted.get(id);
export async function getJob(id: string): Promise<Job | null> {
  const kept = jobs.get(id);
  if (kept !== undefined) return kept;
  const { job } = await getJson<{ job: Job | null }>(`/api/fit?id=${encodeURIComponent(id)}`);
  jobs.set(id, job);
  return job;
}

/** Reads the text of a PDF on this device. */
export async function readPdf(file: File): Promise<string> {
  if (file.size > MAX_FILE) throw new Error('That file is larger than 5 MB. Use a smaller PDF, or paste the text.');
  let text: string;
  const [pdf, { default: Worker }] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')])
    .catch(() => { throw new Error('The PDF reader did not load. Check your connection, or paste the text.'); });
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
    text = out.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  } catch (err) {
    throw new Error(err instanceof Error && err.name === 'PasswordException' ? 'That PDF has a password. Save a copy without one, or paste the text.' : 'We could not read that file. Try another PDF, or paste the text.');
  } finally {
    await task.destroy().catch(() => { /* already closed */ });
    port.terminate();
  }
  if (text.length < MIN_RESUME) throw new Error('There is almost no text in that PDF, so it may be a picture. Paste your resume text below.');
  return text.slice(0, MAX_RESUME);
}
