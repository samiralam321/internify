import { useCallback, useEffect, useState } from 'react';
import { act, getJson, message, useAction } from '../lib/api';
import { shortDate } from '../lib/format';
import type { ReviewItem } from '../types/live';

export default function Review() {
  const [queue, setQueue] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { busy, error: actionError, run } = useAction();
  const load = useCallback(() => getJson<{ queue: ReviewItem[] }>('/api/app?op=review').then((r) => { setQueue(r.queue); setError(null); }, (e) => setError(message(e))), []);
  useEffect(() => { void load(); }, [load]);
  const decide = (id: string, approve: boolean) => void run(async () => { await act('review.decide', { id, approve }); await load(); });
  return (
    <>
      <section className="band"><div className="wrap pagehead"><h1>Review referrers</h1><p>Approve only when the email domain belongs to the company they named. Look at the company’s own website to check.</p></div></section>
      <div className="wrap page stack">
        {error && <p className="note bad" role="alert">{error}</p>}
        {actionError && <p className="note bad" role="alert">{actionError}</p>}
        {queue && !queue.length && <p>Nothing to review.</p>}
        <ul>{queue?.map((p) => (
          <li key={p.id} className="item">
            <header><h3>{p.name}, {p.title} at {p.company}</h3><span className="state">{{ pending: 'Waiting', blocked: 'Blocked', approved: 'Listed' }[p.review]}</span></header>
            <p>{p.email}, confirmed {shortDate(p.verifiedAt)}. <a className="textlink" href={`https://${p.domain}`} target="_blank" rel="noopener noreferrer">Open {p.domain}</a></p>
            {p.reports.map((r, i) => <blockquote key={i}>Report: {r}</blockquote>)}
            <div className="actions"><button type="button" className="btn small solid" disabled={busy} onClick={() => decide(p.id, true)}>{p.reports.length ? 'Clear reports and list' : 'Approve'}</button><button type="button" className="btn small danger" disabled={busy || p.review === 'blocked'} onClick={() => decide(p.id, false)}>Block</button></div>
          </li>
        ))}</ul>
      </div>
    </>
  );
}
