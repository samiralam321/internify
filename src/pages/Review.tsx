import { useCallback, useEffect, useState } from 'react';
import { act, getJson, message, useAction } from '../lib/api';
import { shortDate } from '../lib/format';
import type { FlaggedRole, ReviewItem } from '../types/live';

export default function Review() {
  const [queue, setQueue] = useState<ReviewItem[] | null>(null);
  const [roles, setRoles] = useState<FlaggedRole[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { busy, error: actionError, run } = useAction();
  const load = useCallback(() => getJson<{ queue: ReviewItem[]; roles: FlaggedRole[] }>('/api/app?op=review').then((r) => { setQueue(r.queue); setRoles(r.roles); setError(null); }, (e) => setError(message(e))), []);
  useEffect(() => { void load(); }, [load]);
  const decide = (id: string, approve: boolean) => void run(async () => { await act('review.decide', { id, approve }); await load(); });
  const decideRole = (id: string, hide: boolean) => void run(async () => { await act('role.decide', { id, hide }); await load(); });
  return (
    <>
      <section className="band"><div className="wrap pagehead"><h1>Review referrers</h1><p>Approve only when the email domain belongs to the company they named. Look at the company’s own website to check.</p></div></section>
      <div className="wrap page stack">
        {error && <p className="note bad" role="alert">{error}</p>}
        {actionError && <p className="note bad" role="alert">{actionError}</p>}
        {queue && !queue.length && !roles.length && <p>Nothing to review.</p>}
        <ul>{queue?.map((p) => (
          <li key={p.id} className="item">
            <header><h3>{p.name}, {p.title} at {p.company}</h3><span className="state">{{ pending: 'Waiting', blocked: 'Blocked', approved: 'Listed' }[p.review]}</span></header>
            <p>{p.email}, confirmed {shortDate(p.verifiedAt)}. <a className="textlink" href={`https://${p.domain}`} target="_blank" rel="noopener noreferrer">Open {p.domain}</a></p>
            {p.reports.map((r, i) => <blockquote key={i}>Report: {r}</blockquote>)}
            <div className="actions"><button type="button" className="btn small solid" disabled={busy} onClick={() => decide(p.id, true)}>{p.reports.length ? 'Clear reports and list' : 'Approve'}</button><button type="button" className="btn small danger" disabled={busy || p.review === 'blocked'} onClick={() => decide(p.id, false)}>Block</button></div>
          </li>
        ))}</ul>
        {roles.length > 0 && <h2>Roles students reported</h2>}
        <ul>{roles.map((r) => (
          <li key={r.id} className="item">
            <header><h3>{r.title}{r.company && ` at ${r.company}`}</h3><span className="state">{r.hidden ? 'Hidden' : 'On the list'}</span></header>
            <p>Looks fake: {r.fake}. Closed: {r.closed}. <a className="textlink" href={`/?role=${r.id}`}>Open the role</a></p>
            <div className="actions"><button type="button" className="btn small" disabled={busy} onClick={() => decideRole(r.id, false)}>Keep and clear reports</button><button type="button" className="btn small danger" disabled={busy || r.hidden} onClick={() => decideRole(r.id, true)}>Take off the list</button></div>
          </li>
        ))}</ul>
      </div>
    </>
  );
}
