import { FileText, RefreshCw, Search, Share2, X } from 'lucide-react';
import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AlertButton } from '../components/AlertButton';
import { LinkedInRow } from '../components/LinkedInRow';
import { PullToRefresh } from '../components/PullToRefresh';
import { Numerals } from '../components/Numerals';
import { ResumeForm } from '../components/ResumeForm';
import { RoleDetail } from '../components/RoleDetail';
import { RoleRow } from '../components/RoleRow';
import { ShareCard } from '../components/ShareCard';
import { Sheet } from '../components/Sheet';
import { useFeed, useReferrals } from '../lib/api';
import { BATCHES, fit, setBatch, useBatch, type Batch } from '../lib/batch';
import { batchCard, roleCard } from '../lib/card';
import { isApple, isInstalled, useInstall, useMedia } from '../lib/device';
import { ago, daysApart, plural, short, useNow } from '../lib/format';
import { byFit, useBest, useMatches } from '../lib/match';
import { resumed } from '../lib/place';
import { useResume } from '../lib/resume';
import { Link, closeLayer, setQuery, useRoute } from '../lib/router';
import { say } from '../lib/snack';
import type { LiveRole, RoleKind } from '../types/live';

const KINDS: { id: RoleKind; label: string }[] = [
  { id: 'internship', label: 'Internships' },
  { id: 'fulltime', label: 'Full-time' },
  { id: 'challenge', label: 'Challenges' },
  { id: 'contract', label: 'Hourly contracts' },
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

/** Rows drawn before anything else, enough to fill a tall screen. The rest follow at once, without holding up a tap. */
const FIRST_ROWS = 10;

const BEST = 'Best for you';
const NO_ROLES: LiveRole[] = [];

interface Group { label: string; roles: LiveRole[] }
function firstOf(groups: Group[], limit: number): Group[] {
  const out: Group[] = [];
  let left = limit;
  for (const g of groups) {
    if (left <= 0) break;
    out.push({ label: g.label, roles: g.roles.slice(0, left) });
    left -= g.roles.length;
  }
  return out;
}

function BatchPicker({ batch }: { batch: Batch }) {
  return (
    <fieldset className="picker">
      <legend>When do you graduate?</legend>
      {[...(batch === 'all' || BATCHES.includes(batch) ? BATCHES : [...BATCHES, batch].sort()), 'all' as const].map((b) => (
        <label key={b}>
          <input type="radio" name="batch" checked={batch === b} onChange={() => { setBatch(b); setQuery({ role: null }); }} aria-label={b === 'all' ? 'Every batch' : String(b)} />
          <span>{b === 'all' ? 'All' : short(b)}</span>
        </label>
      ))}
    </fieldset>
  );
}

const openResume = () => setQuery({ resume: '1' }, { layer: true });

/** Asks for the resume once, on the list it will sort. */
function FitRow({ onClose }: { onClose: () => void }) {
  return (
    <div className="installrow fitrow">
      <span className="bars" aria-hidden="true"><i /><i /><i /></span>
      <p><b>See which roles fit you best.</b> Add your resume once. It stays on this device.</p>
      <button type="button" className="btn small solid" onClick={openResume}><FileText size={16} aria-hidden="true" />Add resume</button>
      <button type="button" className="save" aria-label="Do not show this again" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
  );
}

/** Offered from the second visit on, once, to people who have not installed the app. */
function InstallRow() {
  const install = useInstall();
  const [hidden, setHidden] = useState(() => { try { return !lastVisit || localStorage.getItem('internify:noinstall') !== null; } catch { return true; } });
  if (hidden || isInstalled() || !(install || isApple)) return null;
  const close = () => { setHidden(true); try { localStorage.setItem('internify:noinstall', '1'); } catch { /* asked again next time */ } };
  return (
    <div className="installrow">
      <img src="/icons/icon-192.png" alt="" width={44} height={44} />
      <p><b>Internify works as an app.</b> It opens faster and can alert you.</p>
      {install ? <button type="button" className="btn small solid" onClick={() => void install().then(close)}>Install</button> : <Link className="btn small solid" to="/app">See how</Link>}
      <button type="button" className="save" aria-label="Do not show this again" onClick={close}><X size={18} aria-hidden="true" /></button>
    </div>
  );
}

export function Home() {
  const { feed, error, waiting, showWaiting, refresh, refreshing } = useFeed();
  const { referrers } = useReferrals();
  const { query } = useRoute();
  const batch = useBatch();
  const now = useNow();
  const linked = query.get('role');
  const wide = useMedia('(min-width: 64rem)');
  const phone = useMedia('(max-width: 46rem)');
  const sheet = useRef<HTMLElement>(null);
  const arrivedWith = useRef(resumed() ? null : linked);
  const search = useRef<HTMLInputElement>(null);

  const q = query.get('q') ?? '';
  const kind = query.get('type');
  const remote = query.get('remote') === '1';
  const paid = query.get('paid') === '1';
  const sort = query.get('sort') ?? 'new';

  const resume = useResume();
  const matches = useMatches();
  const [askFit, setAskFit] = useState(() => { try { return localStorage.getItem('internify:nofit') === null; } catch { return true; } });
  const hideFit = () => { setAskFit(false); try { localStorage.setItem('internify:nofit', '1'); } catch { /* asked again next time */ } };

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
    if (sort === 'fit' && matches) return [...list].sort(byFit(matches));
    return list;
  }, [forBatch, q, kind, remote, paid, sort, matches]);
  const fitting = useBest(roles, matches);
  const byDay = sort === 'new' || (sort === 'fit' && !matches);
  // Someone searching wants what they typed, in its usual order.
  const best = byDay && !q ? fitting : NO_ROLES;

  // A shared link opens its role even when the visitor's batch would hide it.
  const pinned = linked && !roles.some((r) => r.id === linked) ? feed?.jobs.find((j) => j.id === linked) : undefined;
  const linkedReady = Boolean(linked && feed?.jobs.some((j) => j.id === linked));
  useEffect(() => {
    // Only for a link someone followed here, never when they pick a role themselves.
    if (linkedReady && arrivedWith.current === linked) document.getElementById(`role-${linked}`)?.scrollIntoView({ block: 'center' });
    if (linkedReady) arrivedWith.current = null;
  }, [linkedReady, linked]);

  // A wide screen always shows one role beside the list.
  const shown = feed?.jobs.find((j) => j.id === linked) ?? (wide ? best[0] ?? roles[0] : undefined);
  const openRole = useCallback((id: string) => setQuery({ role: id }, { layer: !wide }), [wide]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof Element && e.target.closest('input, select, textarea, dialog'))) return;
      if (e.key === '/') { e.preventDefault(); search.current?.focus(); }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const names = [...document.querySelectorAll<HTMLElement>('.role .name')];
      const at = names.findIndex((n) => n === document.activeElement);
      const next = names[at + (e.key === 'ArrowDown' ? 1 : -1)];
      if (at < 0 || !next) return;
      e.preventDefault();
      next.focus();
      if (wide) next.click();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [wide]);

  // On a phone the search row slips away while reading down and returns on the way up.
  useEffect(() => {
    if (!phone) return;
    const root = document.documentElement;
    let last = window.scrollY;
    const follow = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      root.dataset.scroll = y > last && (sheet.current?.getBoundingClientRect().top ?? 0) < -60 ? 'down' : 'up';
      last = y;
    };
    window.addEventListener('scroll', follow, { passive: true });
    return () => { window.removeEventListener('scroll', follow); delete root.dataset.scroll; };
  }, [phone]);

  const groups = useMemo(() => {
    const out: Group[] = best.length ? [{ label: BEST, roles: best }] : [];
    const top = new Set(best.map((r) => r.id));
    for (const r of roles) {
      if (top.has(r.id)) continue;
      const label = byDay ? dayGroup(r.postedAt, now) : sort === 'fit' ? 'Best fit first' : sort === 'pay' ? 'Highest pay first' : 'Closing soonest first';
      if (out.at(-1)?.label === label) out.at(-1)?.roles.push(r); else out.push({ label, roles: [r] });
    }
    return out;
  }, [roles, best, byDay, sort, now]);

  // The first screen is drawn alone, then the whole list. After that, a tap on a
  // filter answers at once and the list follows it.
  const [whole, setWhole] = useState(Boolean(linked) || resumed());
  const ready = Boolean(feed);
  useEffect(() => { if (ready) startTransition(() => setWhole(true)); }, [ready]);
  const latest = useMemo(() => (whole ? groups : firstOf(groups, FIRST_ROWS)), [groups, whole]);
  const later = useDeferredValue(latest);
  const drawn = later.length ? later : latest;

  const down = feed?.sources.filter((s) => !s.ok) ?? [];
  const filtered = Boolean(q || kind || remote || paid);
  const who = batch === 'all' ? 'across every batch' : `for the batch of ${batch}`;
  const refer = (r: LiveRole) => helpers.get(r.companySlug ?? '') ?? 0;
  const row = (r: LiveRole) => (
    <RoleRow key={r.id} role={r} now={now} open={shown?.id === r.id} onOpen={openRole}
      isNew={Boolean(lastVisit && r.firstPostedAt > lastVisit)} canRefer={Boolean(refer(r))} match={matches?.[r.id]} />
  );
  const kindChip = (k: typeof KINDS[number]) => <button key={k.id} type="button" className="chip" aria-pressed={kind === k.id} onClick={() => setQuery({ type: kind === k.id ? null : k.id, role: null })}>{k.label}</button>;
  const detail = shown && <RoleDetail key={shown.id} role={shown} batch={batch} now={now} helpers={refer(shown)} />;

  return (
    <>
      <section className="band hero">
        <div className="wrap">
          <div className="copy">
            <h1>{feed ? `${plural(sure, 'role')} open ${who}` : `Roles open ${who}`}</h1>
            <p className="lead">Internships, fresher jobs and challenges you can apply to today. <span>New ones appear here on their own.</span></p>
            <BatchPicker batch={batch} />
          </div>
          <Numerals batch={batch} />
        </div>
      </section>

      {phone && <PullToRefresh onRefresh={async () => { await refresh(); }} busy={refreshing} />}
      <section className="sheet" aria-label="Live roles" ref={sheet}>
        <div className="wrap livebar">
          <p role="status">
            <span className={`dot${error || down.length ? ' off' : ''}`} aria-hidden="true" />
            {!feed && !error && 'Loading the latest roles…'}
            {feed && <>Checked {ago(feed.fetchedAt, now)}<span className="more">. Latest post was {ago(feed.jobs[0]?.postedAt ?? feed.fetchedAt, now)}</span>.</>}
            {feed && down.length > 0 && ' Some sources could not be read just now, so a few roles may be missing.'}
            {feed && error && ' The last refresh failed, so this list may be behind.'}
          </p>
          <div className="actions">
            {!phone && <AlertButton />}
            <button type="button" className="btn icon" onClick={() => void refresh()} disabled={refreshing} aria-label="Check for new roles now" title="Check for new roles now"><RefreshCw size={16} className={refreshing ? 'spin' : undefined} aria-hidden="true" /></button>
            <label className="sr" htmlFor="sort">Sort roles</label>
            <select id="sort" className="input" value={sort === 'fit' && !matches ? 'new' : sort} onChange={(e) => setQuery({ sort: e.target.value === 'new' ? null : e.target.value, role: null })}>
              <option value="new">Newest first</option>{matches && <option value="fit">Best fit</option>}<option value="pay">Highest pay first</option><option value="closing">Closing soonest</option>
            </select>
          </div>
        </div>

        <div className="tools">
          <div className="wrap">
            <div className="search">
              <Search size={18} aria-hidden="true" />
              <label className="sr" htmlFor="q">Search roles</label>
              <input ref={search} id="q" className="input" type="search" enterKeyHint="search" autoComplete="off" value={q} placeholder="Company, role or city" onChange={(e) => setQuery({ q: e.target.value, role: null })} />
            </div>
            <div className="chips" role="group" aria-label="Filter roles">
              {KINDS.slice(0, 2).map(kindChip)}
              <button type="button" className="chip" aria-pressed={remote} onClick={() => setQuery({ remote: remote ? null : '1', role: null })}>Remote</button>
              {KINDS.slice(2).map(kindChip)}
              <button type="button" className="chip" aria-pressed={paid} onClick={() => setQuery({ paid: paid ? null : '1', role: null })}>Pay stated</button>
            </div>
          </div>
        </div>

        <div className="wrap deck">
          <div>
          {feed && !resume && askFit ? <FitRow onClose={hideFit} /> : <InstallRow />}
          {waiting > 0 && <button type="button" className="btn solid fresh" onClick={() => { showWaiting(); setQuery({ role: null }); }}><RefreshCw size={16} aria-hidden="true" />Show {plural(waiting, 'new role')}</button>}
          {!feed && !error && <div aria-hidden="true">{[62, 48, 70, 55, 66, 44].map((w) => <div key={w} className="skeleton"><i className="box" /><i style={{ '--w': `${w}%` } as React.CSSProperties} /></div>)}</div>}
          {!feed && error && (
            <div className="empty">
              <h2>We could not load the roles</h2>
              <p>{error} The Programs page still works.</p>
              <div className="actions"><button type="button" className="btn solid" onClick={() => void refresh()} disabled={refreshing}>Try again</button><Link className="btn" to="/programs">Open programs</Link></div>
            </div>
          )}
          {linked && feed && !linkedReady && !refreshing && <p className="note" style={{ marginTop: '1.25rem' }}>The role you followed has closed or is too old to list. Here is what is open now.</p>}
          {pinned && <><h2 className="day">Shared with you</h2><ul>{row(pinned)}</ul></>}
          {drawn.map((g, i) => <div key={g.label}>
            {g.label === BEST ? <div className="besthead"><h2 className="day">{g.label}</h2><button type="button" onClick={openResume}>Change resume</button></div> : <h2 className="day">{g.label}</h2>}
            <ul>{g.roles.map(row)}</ul>{i === (drawn[0].label === BEST && drawn.length > 1 ? 1 : 0) && <LinkedInRow words={q} />}
          </div>)}
          {feed && !drawn.length && <LinkedInRow words={q} />}
          {feed && !drawn.length && !roles.length && !pinned && (
            <div className="empty">
              <h2>{filtered ? 'Nothing matches those filters' : `Nothing open ${who} right now`}</h2>
              <p>{filtered ? 'Remove a filter or search for something broader.' : 'New posts appear here on their own. You can look at every batch in the meantime.'}</p>
              {filtered
                ? <button type="button" className="btn solid" onClick={() => setQuery({ q: null, type: null, remote: null, paid: null, role: null })}>Clear filters</button>
                : <button type="button" className="btn solid" onClick={() => setBatch('all')}>Show every batch</button>}
            </div>
          )}
          </div>
          {wide && detail && <aside className="side" aria-label="Selected role">{detail}<p className="keys">Press <kbd>/</kbd> to search. Click a role, then <kbd>↑</kbd> <kbd>↓</kbd> to move through the list.</p></aside>}
        </div>
        {!wide && linkedReady && detail && <Sheet labelledBy="role-title" onClose={() => closeLayer('role')}>{detail}</Sheet>}
        {feed && (query.get('share') === 'batch' || (query.get('share') === 'role' && linkedReady && shown)) && (
          <Sheet labelledBy="share-title" onClose={() => closeLayer('share')}>
            <ShareCard card={query.get('share') === 'role' && shown ? roleCard(shown, batch) : batchCard(batch, sure)} onDone={() => closeLayer('share')} />
          </Sheet>
        )}
        {query.get('resume') === '1' && (
          <Sheet labelledBy="resume-title" onClose={() => closeLayer('resume')}>
            <div className="resumesheet">
              <h2 id="resume-title">{resume ? 'Change your resume' : 'Add your resume'}</h2>
              <p>We compare it with every role on the list, here on your device, and put the best ones on top.</p>
              <ResumeForm kept={Boolean(resume)} onDone={() => { say('Resume added. Your best roles come first.'); closeLayer('resume'); }} onCancel={() => closeLayer('resume')} />
            </div>
          </Sheet>
        )}
      </section>

      <section className="band referband">
        <div className="wrap">
          <div>
            <h2>A referral gets your resume read</h2>
            <p>Pick a role. We open the right search for people in that team and write the note for you. You send it from your own email or LinkedIn. No sign-up, no fee.</p>
            <div className="actions"><Link className="onband" to="/referrals">Get a referral</Link></div>
          </div>
          <div className="twooffers"><div>
            <h2 style={{ fontSize: '1.375rem' }}>Not sure where to start?</h2>
            <p>Google STEP, Amazon HackOn, Smart India Hackathon and 40 more yearly programs are sorted by company, with official links.</p>
            <div className="actions"><Link className="onband" to="/programs">See yearly programs</Link></div>
          </div>
          <div>
            <h2 style={{ fontSize: '1.375rem' }}>{batch === 'all' ? 'Know someone who is looking?' : 'Tell your batch'}</h2>
            <p>{batch === 'all' ? 'Send this list to a friend.' : `Send your class group one link to everything open for the batch of ${batch}.`} It stays up to date.</p>
            <div className="actions"><button type="button" className="onband" disabled={!feed} onClick={() => setQuery({ share: 'batch' }, { layer: true })}><Share2 size={16} aria-hidden="true" />Share this list</button></div>
          </div></div>
        </div>
      </section>
    </>
  );
}
