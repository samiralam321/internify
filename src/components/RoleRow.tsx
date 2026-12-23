import { ArrowUpRight, Bookmark, Share2 } from 'lucide-react';
import { useState } from 'react';
import { leftToApply } from '../lib/applied';
import { fit, type Batch } from '../lib/batch';
import { ago, closes, short, shortDate } from '../lib/format';
import { Link } from '../lib/router';
import { track, untrack, useTracker } from '../lib/tracker';
import type { LiveRole } from '../types/live';
import { Mark } from './Mark';

const KIND = { internship: 'Internship', fulltime: 'Full-time', contract: 'Hourly contract', challenge: 'Challenge' } as const;

function batchText(role: LiveRole) {
  if (role.openToAll) return 'Any batch';
  if (!role.batches.length) return 'Batch not stated';
  const [a, z] = [role.batches[0], role.batches.at(-1) as number];
  if (role.batches.length > 2 && z - a === role.batches.length - 1) return `${short(a)} to ${short(z)}`;
  return role.batches.map(short).join(', ');
}

interface Props {
  role: LiveRole;
  batch: Batch;
  now: number;
  isNew: boolean;
  open: boolean;
  onToggle: () => void;
  /** How many verified employees can refer; null while referrals are off. */
  helpers: number | null;
}

export function RoleRow({ role, batch, now, isNew, open, onToggle, helpers }: Props) {
  const saved = useTracker()[role.id];
  const [shared, setShared] = useState(false);
  const company = role.company ?? '';
  const item = { id: role.id, title: role.title, company, url: role.applyUrl };
  const panel = `more-${role.id}`;

  const share = async () => {
    const url = `${window.location.origin}/?role=${role.id}`;
    try {
      if (navigator.share) await navigator.share({ title: `${role.title}${company && ` at ${company}`}`, url });
      else { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 2000); }
    } catch { /* the person closed the share sheet */ }
  };

  return (
    <li className={`role${open ? ' open' : ''}`} id={`role-${role.id}`}>
      <div className="row">
        <Mark name={company || role.title} slug={role.companySlug} />
        <div>
          <button type="button" className="name" aria-expanded={open} aria-controls={panel} onClick={onToggle}>{role.title}</button>
          {isNew && <span className="new">New</span>}
          <p className="where">{company && <b>{company}</b>}{[KIND[role.kind], role.location].filter(Boolean).map((x, i) => <span key={x}>{company || i ? ' · ' : ''}{x}</span>)}</p>
        </div>
        <div className="facts">
          <p className="pay">{role.pay ?? (role.kind === 'challenge' ? 'Prizes' : 'Pay not stated')}</p>
          <p className="fit">{batchText(role)}</p>
        </div>
        <div className="when">
          <p>{ago(role.postedAt, now)}</p>
          {role.deadline && <p className={Date.parse(role.deadline) - now < 3 * 86_400_000 ? 'soon' : ''}>{closes(role.deadline, now)}</p>}
        </div>
        <div className="do">
          <button type="button" className="btn icon" aria-pressed={Boolean(saved)} aria-label={saved ? `Remove ${role.title} from tracker` : `Save ${role.title}`} title={saved ? 'In your tracker' : 'Save'} onClick={() => (saved ? untrack(role.id) : track(item, 'saved'))}>
            <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
          {helpers !== null && role.company && role.kind !== 'challenge' && (
            <Link to={`/referrals?company=${role.companySlug}&role=${role.id}`} className={`btn small${helpers ? ' tint' : ''}`}>{helpers ? `${helpers} can refer` : 'Get referred'}</Link>
          )}
          <a className="btn small solid" href={role.applyUrl} target="_blank" rel="noopener noreferrer" onClick={() => leftToApply(item)}>
            Apply<ArrowUpRight size={16} aria-hidden="true" /><span className="sr"> for {role.title} (opens {role.applyHost})</span>
          </a>
        </div>
      </div>
      {open && (
        <div className="more" id={panel}>
          <dl>
            {role.eligibility && <div><dt>Who can apply</dt><dd>{role.eligibility}</dd></div>}
            {role.duration && <div><dt>Duration</dt><dd>{role.duration}</dd></div>}
            {role.deadline && <div><dt>Last date</dt><dd>{shortDate(role.deadline)}</dd></div>}
            {role.rewards && <div><dt>Rewards</dt><dd>{role.rewards}</dd></div>}
            <div><dt>Apply opens</dt><dd>{role.applyHost}{role.official ? ', the company’s own site or hiring system' : ', a third-party page'}</dd></div>
            <div><dt>Found on</dt><dd><a className="textlink" href={role.postUrl} target="_blank" rel="noopener noreferrer">{role.channel} on Source</a>, first posted {shortDate(role.firstPostedAt)}</dd></div>
          </dl>
          {fit(role, batch) === 'unknown' && <p className="muted">The post does not say which batches can apply. Check the company’s page first.</p>}
          {!role.official && <p className="muted">This link does not go to the company’s own site, and the channel may earn from it. Never pay a fee to apply.</p>}
          <div><button type="button" className="btn small" onClick={() => void share()}><Share2 size={16} aria-hidden="true" />{shared ? 'Link copied' : 'Share this role'}</button></div>
        </div>
      )}
    </li>
  );
}
