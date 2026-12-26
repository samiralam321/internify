import { Bookmark } from 'lucide-react';
import { memo } from 'react';
import { tick } from '../lib/device';
import { ago, closes } from '../lib/format';
import type { Match } from '../lib/match';
import { asItem, batchText, KIND, payText } from '../lib/role';
import { say } from '../lib/snack';
import { track, untrack, useKept } from '../lib/tracker';
import type { LiveRole } from '../types/live';
import { Mark } from './Mark';

interface Props {
  role: LiveRole;
  now: number;
  isNew: boolean;
  /** Shown in the side panel or the sheet. */
  open: boolean;
  onOpen: (id: string) => void;
  /** Some verified employee at this company can refer. */
  canRefer: boolean;
  /** How it fits the resume on this device, when that is known. */
  match?: Match;
}

/** One line of the list. The whole row opens the role; the bookmark is the only other target. */
export const RoleRow = memo(function RoleRow({ role, now, isNew, open, onOpen, canRefer, match }: Props) {
  const kept = useKept(role.id);
  const saved = Boolean(kept);
  const flip = () => {
    tick();
    if (kept) { untrack(role.id); say('Removed from your tracker', { label: 'Undo', run: () => track(kept, kept.stage) }); } else { track(asItem(role), 'saved'); say('Saved to your tracker'); }
  };
  const company = role.company ?? '';
  // One skill in common says too little to print beside a role.
  const fits = match && (match.verdict === 'strong' || (match.verdict === 'possible' && match.have > 1)) ? match : null;
  return (
    <li className={`role${open ? ' open' : ''}`} id={`role-${role.id}`}>
      <Mark name={company || role.title} slug={role.companySlug} logo={role.logo} />
      <div className="what">
        <button type="button" className="name" aria-current={open ? 'true' : undefined} onClick={() => onOpen(role.id)}>{role.title}</button>
        {isNew && <span className="new">New</span>}
        <p className="where">{company && <b>{company}</b>}{company && '\u00a0· '}{[KIND[role.kind], role.location].filter(Boolean).join('\u00a0· ')}</p>
        {fits && <p className={`fits ${fits.verdict}`}><span className="bars" aria-hidden="true"><i /><i /><i /></span><b>{fits.verdict === 'strong' ? 'Strong fit' : 'Possible fit'}</b>{'\u00a0· '}{fits.have} of {fits.of} skills</p>}
      </div>
      <div className="meta">
      <div className="facts">
        <p className={role.pay ? 'pay' : 'fit'}>{payText(role)}</p>
        <p className="fit">{batchText(role)}{canRefer && <b className="refer">Referral open</b>}</p>
      </div>
      <div className="when">
        <p>{ago(role.postedAt, now)}</p>
        {role.deadline && <p className={Date.parse(role.deadline) - now < 3 * 86_400_000 ? 'soon' : ''}>{closes(role.deadline, now)}</p>}
      </div>
      </div>
      <button type="button" className="save" aria-pressed={saved} aria-label={saved ? `Remove ${role.title} from tracker` : `Save ${role.title}`} title={saved ? 'In your tracker' : 'Save'} onClick={flip}>
        <Bookmark size={20} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
      </button>
    </li>
  );
});
