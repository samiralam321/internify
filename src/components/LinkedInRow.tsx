import { ArrowUpRight } from 'lucide-react';

/** LinkedIn does not let other sites copy its jobs, so this opens its own search, already filtered. */
const search = (level: 1 | 2, words: string) =>
  `https://www.linkedin.com/jobs/search/?${new URLSearchParams({ keywords: words || 'software', location: 'India', f_AL: 'true', f_E: String(level), f_TPR: 'r86400', sortBy: 'DD' })}`;

export function LinkedInRow({ words }: { words: string }) {
  const about = words.trim().slice(0, 80);
  return (
    <aside className="linkedin" aria-label="Easy Apply jobs on LinkedIn">
      <img src="/logos/c/linkedin.svg" alt="" width={40} height={40} />
      <p><b>Easy Apply on LinkedIn</b> {about ? `“${about}” in India` : 'Software jobs in India'}, posted in the last 24 hours</p>
      <div className="actions">
        <a className="btn small" href={search(1, about)} target="_blank" rel="noopener noreferrer">Internships<ArrowUpRight size={14} aria-hidden="true" /><span className="sr"> on LinkedIn, opens a new tab</span></a>
        <a className="btn small" href={search(2, about)} target="_blank" rel="noopener noreferrer">Fresher jobs<ArrowUpRight size={14} aria-hidden="true" /><span className="sr"> on LinkedIn, opens a new tab</span></a>
      </div>
    </aside>
  );
}
