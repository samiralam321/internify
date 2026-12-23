import { Search } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Badge } from '../components/Badge';
import { SignIn } from '../components/SignIn';
import { act, useAction, useFeed, useReferrals } from '../lib/api';
import { BATCHES, finalYear, useBatch } from '../lib/batch';
import { ago, closes, plural, useNow } from '../lib/format';
import { Link, navigate, setQuery, useRoute } from '../lib/router';
import type { Me, Referrer, RequestStatus, SentRequest } from '../types/live';

const STATUS: Record<RequestStatus, string> = { sent: 'Waiting for an answer', accepted: 'Said yes', referred: 'Referred', declined: 'Declined', withdrawn: 'Withdrawn', expired: 'No answer in 7 days' };

function StudentForm({ me, onSaved }: { me: Me; onSaved?: () => void }) {
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  const picked = useBatch();
  const s = me.student;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => { await act('student.save', body); await reload(); onSaved?.(); });
  };
  return (
    <form className="form" onSubmit={save}>
      <div className="two">
        <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" className="input" required minLength={2} maxLength={80} autoComplete="name" defaultValue={s?.name} /></div>
        <div className="field"><label htmlFor="batch">Graduation year</label><select id="batch" name="batch" className="input" defaultValue={s?.batch ?? (picked === 'all' ? finalYear : picked)}>{[...new Set([...BATCHES, s?.batch ?? finalYear])].sort().map((b) => <option key={b}>{b}</option>)}</select></div>
      </div>
      <div className="field"><label htmlFor="college">College</label><input id="college" name="college" className="input" required minLength={2} maxLength={120} defaultValue={s?.college} /></div>
      <div className="field"><label htmlFor="resumeUrl">Resume link</label><input id="resumeUrl" name="resumeUrl" className="input" required maxLength={600} inputMode="url" placeholder="drive.google.com/file/…" defaultValue={s?.resumeUrl} /><span className="hint">Set it so anyone with the link can view. Remove your phone number and home address first.</span></div>
      <div className="field"><label htmlFor="profileUrl">LinkedIn, GitHub or portfolio (optional)</label><input id="profileUrl" name="profileUrl" className="input" maxLength={600} inputMode="url" defaultValue={s?.profileUrl ?? ''} /></div>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div><button className="btn solid" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button></div>
    </form>
  );
}

function RequestForm({ person, me }: { person: Referrer; me: Me | null }) {
  const { query } = useRoute();
  const { feed } = useFeed();
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  const roles = (feed?.jobs ?? []).filter((j) => j.companySlug === person.companySlug && j.kind !== 'challenge');
  const [choice, setChoice] = useState(() => roles.find((r) => r.id === query.get('role'))?.id ?? roles[0]?.id ?? 'other');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const role = roles.find((r) => r.id === choice);
  const send = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await act('request.create', { referrerId: person.id, jobTitle: role?.title ?? title, jobUrl: role?.applyUrl ?? url, note });
      await reload();
      navigate('/referrals?done=1');
    });
  };
  const step = !me ? 1 : !me.student ? 2 : 3;
  return (
    <div className="split">
      <div className="panel stack">
        <h2>{['Confirm your email', 'What they will see about you', `Ask ${person.name}`][step - 1]}</h2>
        {!me && <SignIn />}
        {me && !me.student && <StudentForm me={me} />}
        {me?.student && (
          <form className="form" onSubmit={send}>
            <div className="field"><label htmlFor="role">Role at {person.company}</label>
              <select id="role" className="input" value={role ? choice : 'other'} onChange={(e) => setChoice(e.target.value)}>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}<option value="other">Another role</option>
              </select></div>
            {!role && <div className="two">
              <div className="field"><label htmlFor="jt">Job title</label><input id="jt" className="input" required minLength={2} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
              <div className="field"><label htmlFor="ju">Link to the opening</label><input id="ju" className="input" required inputMode="url" maxLength={600} value={url} onChange={(e) => setUrl(e.target.value)} /></div>
            </div>}
            <div className="field"><label htmlFor="note">Why you fit this role</label>
              <textarea id="note" className="input" required minLength={40} maxLength={700} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Name one thing you built or did that matches the role, and what came of it." />
              <span className="hint">{note.trim().length < 40 ? `At least ${40 - note.trim().length} more characters.` : `${700 - note.length} characters left.`}</span></div>
            <p className="muted">They will see your name, college, batch, resume and this note. They see your email only if they say yes.</p>
            {error && <p className="note bad" role="alert">{error}</p>}
            <div className="actions"><button className="btn solid" disabled={busy}>{busy ? 'Sending…' : `Send to ${person.name}`}</button><button type="button" className="btn" onClick={() => setQuery({ to: null })}>Back</button></div>
          </form>
        )}
      </div>
      <Badge person={person}><p className="muted">Can take {plural(person.slotsLeft, 'more request')} this week</p></Badge>
    </div>
  );
}

function Sent({ r, now }: { r: SentRequest; now: number }) {
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const live = r.status === 'sent' || r.status === 'accepted';
  return (
    <li className="item">
      <header><h3>{r.jobTitle}, {r.company}</h3><span className={`state ${r.status}`}>{STATUS[r.status]}</span></header>
      <p className="muted">Asked {r.referrerName}, {r.referrerTitle}, {ago(r.createdAt, now)}.{r.status === 'sent' && ` ${closes(r.expiresAt, now)}.`}</p>
      {r.reply && <blockquote>{r.reply}</blockquote>}
      {error && <p className="note bad" role="alert">{error}</p>}
      {reporting ? (
        <form className="form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await act('report', { referrerId: r.referrerId, reason }); setReporting(false); await reload(); }); }}>
          <div className="field"><label htmlFor={`why-${r.id}`}>What happened?</label><textarea id={`why-${r.id}`} className="input" required minLength={10} maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: asked for money, or does not work there." /></div>
          <div className="actions"><button className="btn small solid" disabled={busy}>Send report</button><button type="button" className="btn small" onClick={() => setReporting(false)}>Cancel</button></div>
        </form>
      ) : (
        <div className="actions">
          {live && <button type="button" className="btn small" disabled={busy} onClick={() => void run(async () => { await act('request.move', { id: r.id, status: 'withdrawn' }); await reload(); })}>Withdraw</button>}
          {r.reported ? <span className="muted">You reported this person. We are looking into it.</span> : <button type="button" className="btn small danger" onClick={() => setReporting(true)}>Report</button>}
        </div>
      )}
    </li>
  );
}

function Nobody({ company, slug }: { company: string; slug: string }) {
  const { me, reload } = useReferrals();
  const { busy, error, run } = useAction();
  const [copied, setCopied] = useState(false);
  const [asking, setAsking] = useState(false);
  const watching = me?.watches.some((w) => w.companySlug === slug);
  const invite = async () => {
    const text = `Do you work at ${company}? You can refer students for free on Internify. It takes a work email and two minutes: ${window.location.origin}/refer`;
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { window.prompt('Copy this invitation', text); }
  };
  return (
    <div className="empty">
      <h2>No one from {company} is listed yet</h2>
      <p>We only list people who confirmed their work mailbox at {company}, so this stays empty until one joins. We can email you when that happens, or you can invite a senior or alumnus who works there.</p>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="btn solid" disabled={busy} onClick={() => (me ? void run(async () => { await act('watch', { company, on: !watching }); await reload(); }) : setAsking(true))}>{watching ? 'Stop telling me' : 'Tell me when someone joins'}</button>
        <button type="button" className="btn" onClick={() => void invite()}>{copied ? 'Invitation copied' : 'Copy an invitation'}</button>
      </div>
      {watching && <p>We will email {me?.email} when someone from {company} joins.</p>}
      {asking && !me && <div className="panel" style={{ width: '100%' }}><SignIn /></div>}
    </div>
  );
}

export default function Referrals() {
  const { enabled, referrers, me, error, reload } = useReferrals();
  const { feed } = useFeed();
  const { query } = useRoute();
  const now = useNow();
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const { run: runAccount, error: accountError, busy: accountBusy } = useAction();

  const slug = query.get('company');
  const role = feed?.jobs.find((j) => j.id === query.get('role'));
  const person = referrers.find((r) => r.id === query.get('to'));
  const companies = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of referrers) m.set(r.companySlug, r.company);
    for (const j of feed?.jobs ?? []) if (j.company && j.companySlug && !m.has(j.companySlug)) m.set(j.companySlug, j.company);
    return m;
  }, [referrers, feed]);
  const companyName = slug ? companies.get(slug) ?? slug.replace(/-/g, ' ') : '';
  const shown = referrers.filter((r) => (slug ? r.companySlug === slug : `${r.company} ${r.helpsWith} ${r.title}`.toLowerCase().includes(text.toLowerCase().trim())));

  return (
    <>
      <section className="band"><div className="wrap pagehead">
        <h1>Ask someone who really works there</h1>
        <p>Everyone listed here opened a code sent to their company mailbox. Asking is free, and you can have three unanswered requests at a time, so each one gets read.</p>
      </div></section>
      <div className="wrap page stack wide">
        {query.get('done') && <p className="note good" role="status">Sent. We will email you when they answer. If they are busy, the request closes by itself in 7 days.</p>}
        {error && enabled === null && <div className="empty"><h2>We could not load referrers</h2><p>{error}</p><button type="button" className="btn solid" onClick={() => void reload()}>Try again</button></div>}
        {enabled === false && <div className="empty"><h2>Referrals open soon</h2><p>We are still setting up the email check for employees. Until it runs, nobody can be listed, because we will not show a referrer we have not verified.</p><Link className="btn solid" to="/">See live roles</Link></div>}
        {enabled && person && <RequestForm key={person.id} person={person} me={me} />}
        {enabled && !person && (
          <section className="stack">
            {role && <p className="note">For <b>{role.title}</b> at {role.company}. <button type="button" className="textlink" onClick={() => setQuery({ role: null, company: null })}>Choose another company</button></p>}
            {!role && <div className="search" style={{ maxWidth: '30rem' }}><Search size={18} aria-hidden="true" /><label className="sr" htmlFor="company">Company</label>
              <input id="company" className="input" type="search" list="companies" placeholder="Which company?" value={slug ? companyName : text}
                onChange={(e) => { const v = e.target.value; const hit = [...companies].find(([, n]) => n.toLowerCase() === v.toLowerCase().trim()); setText(v); setQuery({ company: hit?.[0] ?? null }); }} />
              <datalist id="companies">{[...companies.values()].sort().map((c) => <option key={c} value={c} />)}</datalist></div>}
            {shown.length > 0 && <div className="badges">{shown.map((r) => <Badge key={r.id} person={r}><button type="button" className="btn solid" disabled={r.slotsLeft < 1} onClick={() => setQuery({ to: r.id, done: null })}>{r.slotsLeft ? 'Ask for a referral' : 'Full this week'}</button></Badge>)}</div>}
            {!shown.length && slug && <Nobody key={slug} company={companyName} slug={slug} />}
            {!shown.length && !slug && <div className="empty"><h2>{referrers.length ? 'No match for that search' : 'The first referrers are joining'}</h2><p>{referrers.length ? 'Try the full company name.' : 'Nobody is listed yet. Type a company above to be told when one of its employees joins, or send this page to a senior who works somewhere you want to be.'}</p><Link className="btn" to="/refer">I can refer students</Link></div>}
          </section>
        )}
        {me && me.sent.length > 0 && !person && <section><h2>Your requests</h2><ul style={{ marginTop: '1rem' }}>{me.sent.map((r) => <Sent key={r.id} r={r} now={now} />)}</ul></section>}
        {!person && (
          <section className="split">
            <div className="stack prose">
              <h2>How we keep it real</h2>
              <p><b>The mailbox is the proof.</b> A name or a LinkedIn link can be copied. Opening a code inside a company mailbox cannot. Personal and college addresses are refused.</p>
              <p><b>Unknown companies wait.</b> If we do not already know a company’s email domain, a person checks it before anyone from there is listed.</p>
              <p><b>It wears off.</b> After 90 days without confirming the mailbox again, a referrer drops off the list. People change jobs.</p>
              <p><b>You can report.</b> Three reports take someone off the list until we have looked. Asking for money is always a reason.</p>
              <p className="muted">A referral gets your resume read. It does not promise an interview.</p>
            </div>
            {me && <div className="panel stack">
              <h3>Your details</h3>
              {editing || !me.student ? <StudentForm me={me} onSaved={() => setEditing(false)} /> : <><p>{me.student.name}, {me.student.college}, batch of {me.student.batch}<br /><a className="textlink" href={me.student.resumeUrl} target="_blank" rel="noopener noreferrer">Resume</a></p><div><button type="button" className="btn small" onClick={() => setEditing(true)}>Edit</button></div></>}
              <p className="muted">Signed in as {me.email}</p>
              {accountError && <p className="note bad" role="alert">{accountError}</p>}
              <div className="actions"><button type="button" className="btn small" disabled={accountBusy} onClick={() => void runAccount(async () => { await act('logout'); await reload(); })}>Sign out</button><Link className="textlink" to="/privacy">Delete my data</Link></div>
            </div>}
          </section>
        )}
      </div>
    </>
  );
}
