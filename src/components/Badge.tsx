import { ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { plural, shortDate } from '../lib/format';
import type { Referrer } from '../types/live';
import { Mark } from './Mark';

type Shown = Pick<Referrer, 'name' | 'title' | 'company' | 'companySlug' | 'domain' | 'helpsWith' | 'verifiedAt'> & { referredCount?: number; logo?: string | null };

export function Badge({ person, children }: { person: Shown; children?: ReactNode }) {
  return (
    <article className="badge">
      <div className="who">
        <Mark name={person.company} slug={person.companySlug} logo={person.logo} />
        <div><b>{person.name}</b><span className="muted">{person.title}, {person.company}</span></div>
      </div>
      <p className="say">{person.helpsWith}</p>
      <p className="proof"><ShieldCheck size={18} aria-hidden="true" /><span>Opened a code sent to their {person.domain} mailbox on {shortDate(person.verifiedAt)}{person.referredCount ? `. ${plural(person.referredCount, 'student')} referred here` : ''}</span></p>
      {children}
    </article>
  );
}
