import type { Job } from '../../shared/fit.js';
import { getJson } from './api';
import { createStore } from './store';

/** The student's resume as text. It stays on this device and is never sent anywhere. */
export interface Resume { text: string; at: string }

export const MIN_RESUME = 200;
export const MAX_RESUME = 20_000;
export const MIN_JOB = 200;
const MAX_FILE = 5_000_000;
const MAX_PAGES = 6;

const resume = createStore<Resume | null>('internify:resume', null, (v): v is Resume | null => v === null || (typeof (v as Resume)?.text === 'string' && typeof (v as Resume).at === 'string'));
export const useResume = resume.use;
export const saveResume = (text: string) => resume.set({ text, at: new Date().toISOString() });
export const forgetResume = () => resume.set(null);

/** What each role asks for, kept until the page is closed. Null: its page cannot be read. */
const jobs = new Map<string, Job | null>();
export const keepJob = (id: string, job: Job) => jobs.set(id, job);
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
