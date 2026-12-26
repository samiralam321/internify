import { ArrowUpRight, Bookmark, Share2 } from 'lucide-react';
import { useAbout } from '../lib/about';
import { leftToApply } from '../lib/applied';
import { fit, type Batch } from '../lib/batch';
import { tick } from '../lib/device';
import { ago, closes, shortDate } from '../lib/format';
import { Link, setQuery } from '../lib/router';
import { asItem, batchText, KIND, payText } from '../lib/role';
import { track, untrack, useTracker } from '../lib/tracker';
import type { LiveRole } from '../types/live';
import { FitCheck } from './FitCheck';
import { GetReady } from './GetReady';
import { Mark } from './Mark';
import { Proof, Replies } from './Proof';

interface Props {
  role: LiveRole;
  batch: Batch;
  now: number;
  /** How many verified employees can refer. */
  helpers: number;
}

/** Everything known about one role. The same content fills the side panel and the phone's sheet. */
export function RoleDetail({ role, batch, now, helpers }: Props) {
  const saved = useTracker()[role.id];
  const about = useAbout(role.id);
  const company = role.company ?? '';
  const item = asItem(role);

  return (
    <div className="roledetail">
      <div className="body">
        <header>
          <Mark name={company || role.title} slug={role.companySlug} logo={role.logo} />
          <div>
            <h2 id="role-title">{role.title}</h2>
            <p className="muted">{[company, KIND[role.kind], role.location].filter(Boolean).join(' · ')}</p>
          </div>
        </header>
        <dl>
          <div><dt>Pay</dt><dd>{payText(role)}</dd></div>
          <div><dt>Batch</dt><dd>{batchText(role)}</dd></div>
          {role.duration && <div><dt>Duration</dt><dd>{role.duration}</dd></div>}
          {role.deadline && <div><dt>Last date</dt><dd>{shortDate(role.deadline)}. {closes(role.deadline, now)}</dd></div>}
          <div><dt>Posted</dt><dd>{ago(role.postedAt, now)}{shortDate(role.firstPostedAt) !== shortDate(role.postedAt) && `, first on ${shortDate(role.firstPostedAt)}`}</dd></div>
          {role.eligibility && <div><dt>Who can apply</dt><dd>{role.eligibility}</dd></div>}
          {role.rewards && <div><dt>Rewards</dt><dd>{role.rewards}</dd></div>}
        </dl>
        <Proof role={role} about={about} now={now} />
        {fit(role, batch) === 'unknown' && <p className="note">The post does not say which batches can apply. Check the company’s page first.</p>}
        {role.kind !== 'challenge' && <FitCheck key={role.id} id={role.id} title={role.title} batches={role.batches} applyUrl={role.applyUrl} />}
        <div className="actions">
          <button type="button" className="btn small" aria-pressed={Boolean(saved)} onClick={() => { tick(); if (saved) untrack(role.id); else track(item, 'saved'); }}>
            <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />{saved ? 'In your tracker' : 'Save'}
          </button>
          <button type="button" className="btn small" onClick={() => setQuery({ role: role.id, share: 'role' }, { layer: true })}><Share2 size={16} aria-hidden="true" />Share</button>
        </div>
        {saved && role.kind !== 'challenge' && <GetReady key={`ready-${role.id}`} id={role.id} about={about} />}
        <Replies about={about} company={company} />
      </div>
      <div className="foot-actions">
        {role.company && role.kind !== 'challenge' && (
          <Link to={`/referrals?role=${role.id}`} className={`btn${helpers ? ' tint' : ''}`}>{helpers ? `${helpers} can refer you` : 'Get referred'}</Link>
        )}
        <a className="btn solid" href={role.applyUrl} target="_blank" rel="noopener noreferrer" onClick={() => leftToApply(item)}>
          Apply<ArrowUpRight size={18} aria-hidden="true" /><span className="sr"> for {role.title} (opens {role.applyHost})</span>
        </a>
      </div>
    </div>
  );
}
