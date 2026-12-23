import { useEffect, useState } from 'react';
import { track, useTracker, type Tracked } from '../lib/tracker';
import { onApply } from '../lib/applied';
import { hush } from '../lib/snack';

type Item = Omit<Tracked, 'stage' | 'at'>;

/** After someone comes back from an application page, offer to track it in one tap. */
export function ApplyPrompt() {
  const [left, setLeft] = useState<Item | null>(null);
  const [ask, setAsk] = useState<Item | null>(null);
  const tracked = useTracker();
  useEffect(() => onApply(setLeft), []);
  useEffect(() => {
    if (!left) return;
    const back = () => { if (!document.hidden) { hush(); setAsk(left); setLeft(null); } };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); };
  }, [left]);

  if (!ask || (tracked[ask.id] && tracked[ask.id].stage !== 'saved')) return null;
  return (
    <div className="ask" role="status">
      <p>Did you apply to <b>{ask.title}</b>{ask.company && ` at ${ask.company}`}?</p>
      <div className="actions">
        <button type="button" className="btn small tint" onClick={() => { track(ask, 'applied'); setAsk(null); }}>Yes, track it</button>
        <button type="button" className="btn small" onClick={() => setAsk(null)}>Not yet</button>
      </div>
    </div>
  );
}
