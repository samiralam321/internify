import { RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Numerals } from '../components/Numerals';
import { RoleRow } from '../components/RoleRow';
import { useFeed, useReferrals } from '../lib/api';
import { BATCHES, fit, setBatch, useBatch, type Batch } from '../lib/batch';
import { ago, daysApart, plural, short, useNow } from '../lib/format';
import { Link, setQuery, useRoute } from '../lib/router';
import type { LiveRole, RoleKind } from '../types/live';

const KINDS: { id: RoleKind; label: string }[] = [
  { id: 'internship', label: 'Internships' },
  { id: 'fulltime', label: 'Full-time' },
  { id: 'contract', label: 'Hourly contracts' },
  { id: 'challenge', label: 'Challenges' },
];

/** When this person last had the page open, read once per visit. */
const lastVisit = (() => {
  try {
    const seen = localStorage.getItem('internify:seen');
    localStorage.setItem('internify:seen', new Date().toISOString());
    return seen;
  } catch { return null; }
})();

function dayGroup(iso: string, now: number) {
  const days = daysApart(iso, now);
  if (days <= 0) return 'Posted today';
  if (days === 1) return 'Yesterday';
  return days < 7 ? 'Earlier this week' : days < 14 ? 'Last week' : 'Older, still listed';
}

function BatchPicker({ batch }: { batch: Batch }) {
  return (
    <fieldset className="picker">
      <legend>When do you graduate?</legend>
      {[...(batch === 'all' || BATCHES.includes(batch) ? BATCHES : [...BATCHES, batch].sort()), 'all' as const].map((b) => (
        <label key={b}>
          <input type="radio" name="batch" checked={batch === b} onChange={() => setBatch(b)} aria-label={b === 'all' ? 'Every batch' : String(b)} />
          <span>{b === 'all' ? 'All' : short(b)}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Home() {
  const { feed, error, waiting, showWaiting, refresh, refreshing } = useFeed();
  const { enabled, referrers } = useReferrals();
  const { query } = useRoute();
  const batch = useBatch();
  const now = useNow();
  const linked = query.get('role');
  const [open, setOpen] = useState<string | null>(linked);

  const q = query.get('q') ?? '';
  const kind = query.get('type');
  const remote = query.get('remote') === '1';
  const paid = query.get('paid') === '1';
  const sort = query.get('sort') ?? 'new';

  const helpers = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of referrers) if (r.slotsLeft > 0) m.set(r.companySlug, (m.get(r.companySlug) ?? 0) + 1);
    return m;
  }, [referrers]);

  const forBatch = useMemo(() => (feed?.jobs ?? []).filter((j) => fit(j, batch) !== 'no'), [feed, batch]);
  const sure = forBatch.filter((j) => fit(j, batch) === 'yes').length;

  const roles = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = forBatch.filter((j) => {
      if (kind && j.kind !== kind) return false;
      if (remote && !j.remote) return false;
      if (paid && !j.pay) return false;
      const hay = `${j.title} ${j.company ?? ''} ${j.location ?? ''} ${j.kind}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    if (sort === 'pay') return [...list].sort((a, b) => (b.payMonthly ?? -1) - (a.payMonthly ?? -1));
    if (sort === 'closing') return [...list].sort((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'));
    return list;
  }, [forBatch, q, kind, remote, paid, sort]);

  // A shared link opens its role even when the visitor's batch would hide it.
  const pinned = linked && !roles.some((r) => r.id === linked) ? feed?.jobs.find((j) => j.id === linked) : undefined;
  const linkedReady = Boolean(linked && feed?.jobs.some((j) => j.id === linked));
  useEffect(() => {
    if (linkedReady) document.getElementById(`role-${linked}`)?.scrollIntoView({ block: 'center' });
  }, [linkedReady, linked]);

  const groups = useMemo(() => {
    const out: { label: string; roles: LiveRole[] }[] = [];
    for (const r of roles) {
      const label = sort === 'new' ? dayGroup(r.postedAt, now) : sort === 'pay' ? 'Highest pay first' : 'Closing soonest first';
      if (out.at(-1)?.label === label) out.at(-1)?.roles.push(r); else out.push({ label, roles: [r] });
    }
    return out;
  }, [roles, sort, now]);

  const down = feed?.sources.filter((s) => !s.ok) ?? [];
  const filtered = Boolean(q || kind || remote || paid);
  const who = batch === 'all' ? 'across every batch' : `for the batch of ${batch}`;
  const row = (r: LiveRole) => (
    <RoleRow key={r.id} role={r} batch={batch} now={now} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)}
      isNew={Boolean(lastVisit && r.firstPostedAt > lastVisit)} helpers={enabled ? helpers.get(r.companySlug ?? '') ?? 0 : null} />
  );

  return (
    <>
      <section className="band hero">
        <div className="wrap">
          <div className="copy">
            <h1>{feed ? `${plural(sure, 'role')} open ${who}` : `Roles open ${who}`}</h1>
            <p className="lead">Internships, fresher jobs and challenges you can apply to today. The list refreshes itself through the day.</p>
            <BatchPicker batch={batch} />
          </div>
          <Numerals batch={batch} />
        </div>
      </section>

      <section className="sheet" aria-label="Live roles">
        <div className="wrap livebar">
          <p role="status">
            <span className={`dot${error || down.length ? ' off' : ''}`} aria-hidden="true" />
            {!feed && !error && 'Loading the latest roles…'}
            {feed && `Checked ${ago(feed.fetchedAt, now)}. Latest post was ${ago(feed.jobs[0]?.postedAt ?? feed.fetchedAt, now)}.`}
            {feed && down.length > 0 && ' Some sources could not be read just now, so a few roles may be missing.'}
            {feed && error && ' The last refresh failed, so this list may be behind.'}
          </p>
          <div className="actions">
            <button type="button" className="textlink" onClick={() => void refresh()} disabled={refreshing}>{refreshing ? 'Checking…' : 'Check now'}</button>
            <label className="sr" htmlFor="sort">Sort roles</label>
            <select id="sort" className="input" value={sort} onChange={(e) => setQuery({ sort: e.target.value === 'new' ? null : e.target.value })}>
              <option value="new">Newest first</option><option value="pay">Highest pay first</option><option value="closing">Closing soonest</option>
            </select>
          </div>
        </div>

        <div className="tools">
          <div className="wrap">
            <div className="search">
              <Search size={18} aria-hidden="true" />
              <label className="sr" htmlFor="q">Search roles</label>
              <input id="q" className="input" type="search" value={q} placeholder="Company, role or city" onChange={(e) => setQuery({ q: e.target.value, role: null })} />
            </div>
            <div className="chips" role="group" aria-label="Filter roles">
              {KINDS.map((k) => <button key={k.id} type="button" className="chip" aria-pressed={kind === k.id} onClick={() => setQuery({ type: kind === k.id ? null : k.id })}>{k.label}</button>)}
              <button type="button" className="chip" aria-pressed={remote} onClick={() => setQuery({ remote: remote ? null : '1' })}>Remote</button>
              <button type="button" className="chip" aria-pressed={paid} onClick={() => setQuery({ paid: paid ? null : '1' })}>Pay stated</button>
            </div>
          </div>
        </div>

        <div className="wrap">
          {waiting > 0 && <button type="button" className="btn solid fresh" onClick={() => { showWaiting(); setQuery({ role: null }); }}><RefreshCw size={16} aria-hidden="true" />Show {plural(waiting, 'new role')}</button>}
          {!feed && !error && <div aria-hidden="true">{[62, 48, 70, 55, 66, 44].map((w) => <div key={w} className="skeleton"><i style={{ '--w': `${w}%` } as React.CSSProperties} /></div>)}</div>}
          {!feed && error && (
            <div className="empty">
              <h2>We could not load the roles</h2>
              <p>{error} The Programs page still works.</p>
              <div className="actions"><button type="button" className="btn solid" onClick={() => void refresh()} disabled={refreshing}>Try again</button><Link className="btn" to="/programs">Open programs</Link></div>
            </div>
          )}
          {linked && feed && !linkedReady && <p className="note" style={{ marginTop: '1.25rem' }}>The role you followed has closed or is too old to list. Here is what is open now.</p>}
          {pinned && <><h2 className="day">Shared with you</h2><ul>{row(pinned)}</ul></>}
          {groups.map((g) => <div key={g.label}><h2 className="day">{g.label}</h2><ul>{g.roles.map(row)}</ul></div>)}
          {feed && !roles.length && !pinned && (
            <div className="empty">
              <h2>{filtered ? 'Nothing matches those filters' : `Nothing open ${who} right now`}</h2>
              <p>{filtered ? 'Remove a filter or search for something broader.' : 'New posts appear here on their own. You can look at every batch in the meantime.'}</p>
              {filtered
                ? <button type="button" className="btn solid" onClick={() => setQuery({ q: null, type: null, remote: null, paid: null })}>Clear filters</button>
                : <button type="button" className="btn solid" onClick={() => setBatch('all')}>Show every batch</button>}
            </div>
          )}
        </div>
      </section>

      <section className="band referband">
        <div className="wrap">
          <div>
            <h2>Referrals from people we checked</h2>
            <p>To offer a referral here, an employee must open a code we send to their company mailbox, and again every 90 days. You see their name, role and company domain. They see your resume. Nobody pays.</p>
            <div className="actions"><Link className="onband" to="/referrals">Find a referrer</Link><Link className="onband" to="/refer">I can refer students</Link></div>
          </div>
          <div>
            <h2 style={{ fontSize: '1.375rem' }}>Not sure where to start?</h2>
            <p>Google STEP, Amazon HackOn, Smart India Hackathon and 40 more yearly programs are sorted by company, with official links.</p>
            <div className="actions"><Link className="onband" to="/programs">See yearly programs</Link></div>
          </div>
        </div>
      </section>
    </>
  );
}
