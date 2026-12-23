import { ArrowUpRight, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { OPPORTUNITIES } from '../data/opportunities';
import { Mark } from '../components/Mark';
import { ago, useNow } from '../lib/format';
import { Link } from '../lib/router';
import { STAGES, STAGE_LABEL, importOldSaves, track, untrack, useTracker, type Stage } from '../lib/tracker';

const HINT: Record<Stage, string> = {
  saved: 'Tap the bookmark on a role to keep it here.',
  applied: 'Come back from an application and we ask if you applied.',
  interview: 'Move a role here when they call you.',
  offer: 'This one is up to you.',
};

export default function Tracker() {
  const items = Object.values(useTracker()).sort((a, b) => b.at.localeCompare(a.at));
  const now = useNow();
  useEffect(() => importOldSaves(OPPORTUNITIES), []);
  return (
    <>
      <section className="band"><div className="wrap pagehead"><h1>Where each application stands</h1><p>Kept on this device only. Clearing your browser data removes it.</p></div></section>
      <div className="wrap page">
        {!items.length && <p className="note" style={{ marginBottom: '2rem' }}>Nothing tracked yet. <Link className="textlink" to="/">Look at live roles</Link> and save one.</p>}
        <div className="board">
          {STAGES.map((stage) => {
            const list = items.filter((i) => i.stage === stage);
            return (
              <section key={stage} aria-label={STAGE_LABEL[stage]}>
                <h2>{STAGE_LABEL[stage]}<span>{list.length}</span></h2>
                {!list.length && <p className="muted" style={{ paddingTop: '1rem' }}>{HINT[stage]}</p>}
                <ul>
                  {list.map((i) => (
                    <li key={i.id}>
                      <div className="who"><Mark name={i.company || i.title} slug={i.slug} logo={i.logo} /><div><p className="title">{i.title}</p><p className="muted">{i.company && `${i.company}, `}{ago(i.at, now)}</p></div></div>
                      <div className="actions" style={{ flexWrap: 'nowrap' }}>
                        <label className="sr" htmlFor={`stage-${i.id}`}>Stage of {i.title}</label>
                        <select id={`stage-${i.id}`} className="input" value={i.stage} onChange={(e) => track(i, e.target.value as Stage)}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select>
                        <a className="btn icon" href={i.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${i.title}`}><ArrowUpRight size={18} aria-hidden="true" /></a>
                        <button type="button" className="btn icon" onClick={() => untrack(i.id)} aria-label={`Remove ${i.title}`}><Trash2 size={18} aria-hidden="true" /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
