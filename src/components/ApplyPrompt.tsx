import { useEffect, useState } from 'react';
import { track, useTracker, type Item } from '../lib/tracker';
import { onApply } from '../lib/applied';
import { useDraft } from '../lib/place';
import { hush } from '../lib/snack';

/** After someone comes back from an application page, offer to track it in one tap. */
export function ApplyPrompt() {
  const [left, setLeft] = useDraft<Item | null>('applying', null);
  // The app was closed while they were applying: ask now.
  const [ask, setAsk] = useState<Item | null>(left);
  const tracked = useTracker();
  useEffect(() => onApply(setLeft), [setLeft]);
  useEffect(() => {
    if (!left) return;
    const back = () => { if (!document.hidden) { hush(); setAsk(left); setLeft(null); } };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); };
  }, [left, setLeft]);

  if (!ask || (tracked[ask.id] && tracked[ask.id].stage !== 'saved')) return null;
  return (
    <div className="ask" role="status">
      <p>Did you apply to <b>{ask.title}</b>{ask.company && ` at ${ask.company}`}?</p>
      <div className="actions">
        <button type="button" className="btn small tint" onClick={() => { track(ask, 'applied'); setLeft(null); setAsk(null); }}>Yes, track it</button>
        <button type="button" className="btn small" onClick={() => { setLeft(null); setAsk(null); }}>Not yet</button>
      </div>
    </div>
  );
}
