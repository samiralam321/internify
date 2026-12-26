import { ArrowUpRight, GraduationCap, Megaphone, Search, Users, type LucideIcon } from 'lucide-react';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Badge } from '../components/Badge';
import { Mark } from '../components/Mark';
import { SignIn } from '../components/SignIn';
import { act, useAction, useFeed, useReferrals } from '../lib/api';
import { signOut } from '../lib/backup';
import { WAIT_DAYS, addAsk, changeAsk, isDue, removeAsk, saveDetails, useAsks, useDetails, type Ask } from '../lib/asks';
import { BATCHES, fit, useBatch } from '../lib/batch';
import { ago, closes, useNow } from '../lib/format';
import { LISTED_MAX, NOTE_MAX, findPosts, findSeniors, findTeam, firstName, followUp, fullMessage, gmailLink, isWebLink, mailLink, shortNote, subject, teamOf, withHttps, type Target } from '../lib/message';
import { asItem } from '../lib/role';
import { forgetDrafts, useDraft } from '../lib/place';
import { Link, setQuery, useRoute } from '../lib/router';
import type { LiveRole, Referrer, RequestStatus, SentRequest } from '../types/live';

type Opening = Target & { roleId: string | null; slug?: string | null; logo?: string | null };
const openingOf = (r: LiveRole): Opening => { const { id, ...item } = asItem(r); return { ...item, roleId: id }; };

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { window.prompt('Copy this', text); return false; }
}

/** Brings the first step to the top once the new content is on the page. */
const toSteps = () => requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById('steps')?.scrollIntoView()));

function Step({ n, title, children, aside, later = false }: { n: number; title: string; children: ReactNode; aside?: ReactNode; later?: boolean }) {
  return (
    <section className={`step${later ? ' later' : ''}`} aria-labelledby={`step-${n}`}>
      <span className="num" aria-hidden="true">{n}</span>
      <header><h2 id={`step-${n}`}><span className="sr">Step {n}: </span>{title}</h2>{aside}</header>
      <div className="inside">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ 1. the role */

function PickRole({ onPick, startWith }: { onPick: (o: Opening) => void; startWith: { slug: string; name: string } | null }) {
  const { feed, error } = useFeed();
  const batch = useBatch();
  const [text, setText] = useState(startWith?.name ?? '');
  const [own, setOwn] = useState(false);
  const roles = useMemo(() => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return (feed?.jobs ?? []).filter((j) => j.company && j.kind !== 'challenge' && (words.length ? words.every((w) => `${j.company} ${j.title}`.toLowerCase().includes(w)) : fit(j, batch) !== 'no'));
  }, [feed, text, batch]);
  const manual = own || (!feed && Boolean(error)) || Boolean(feed && !roles.length && text.trim());

  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const link = e.currentTarget.elements.namedItem('url') as HTMLInputElement;
    if (!isWebLink(link.value)) { link.setCustomValidity('Paste the full link to the opening.'); link.reportValidity(); return; }
    onPick({ company: String(f.get('company')).trim(), title: String(f.get('title')).trim(), url: withHttps(link.value), roleId: null });
  };

  return (
    <div className="stack" style={{ gap: '1rem' }}>
      <div className="search"><Search size={18} aria-hidden="true" /><label className="sr" htmlFor="find">Company or role</label>
        <input id="find" className="input" type="search" autoComplete="off" placeholder="Company or role" value={text} onChange={(e) => { setText(e.target.value); setOwn(false); }} /></div>
      {!feed && !error && <p className="muted">Loading the latest roles…</p>}
      {!manual && roles.length > 0 && (
        <ul className="picks">{roles.slice(0, 6).map((r) => (
          <li key={r.id}><button type="button" onClick={() => onPick(openingOf(r))}><Mark name={r.company ?? r.title} slug={r.companySlug} logo={r.logo} /><span><b>{r.title}</b><span className="muted">{r.company}{r.location && ` · ${r.location}`}</span></span></button></li>
        ))}</ul>
      )}
      {!manual && feed && <p className="muted">{roles.length > 6 && `Showing the newest 6 of ${roles.length}. Search to see others. `}<button type="button" className="textlink" onClick={() => setOwn(true)}>My role is not here</button></p>}
      {manual && (
        <form className="form panel" onSubmit={add}>
          <p>{own || !text.trim() ? 'Add any opening you found elsewhere.' : `Nothing listed for “${text.trim()}”. You can still ask: add the opening yourself.`}</p>
          <div className="two">
            <div className="field"><label htmlFor="oc">Company</label><input key={text} id="oc" name="company" className="input" required minLength={2} maxLength={80} defaultValue={text.trim()} /></div>
            <div className="field"><label htmlFor="ot">Role</label><input id="ot" name="title" className="input" required minLength={2} maxLength={120} placeholder="Software Engineer Intern" /></div>
          </div>
          <div className="field"><label htmlFor="ou">Link to the opening</label><input id="ou" name="url" className="input" required maxLength={600} inputMode="url" placeholder="company.com/careers/…" onInput={(e) => e.currentTarget.setCustomValidity('')} /></div>
          <div className="actions"><button className="btn solid">Use this role</button>{own && <button type="button" className="btn" onClick={() => setOwn(false)}>Back to the list</button>}</div>
        </form>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ 2. the person */

function Way({ href, Icon, title, children }: { href: string; Icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li><a href={href} target="_blank" rel="noopener noreferrer"><Icon size={22} aria-hidden="true" /><span><b>{title}</b><span className="muted">{children}</span></span><ArrowUpRight size={18} aria-hidden="true" /><span className="sr"> (opens LinkedIn in a new tab)</span></a></li>
  );
}

function FindPerson({ opening, people, chosen, onChoose }: { opening: Opening; people: Referrer[]; chosen: Referrer | null; onChoose: (p: Referrer | null) => void }) {
  const { college } = useDetails();
  const { company, title } = opening;
  return (
    <div className="stack" style={{ gap: '1rem' }}>
      {people.length > 0 && <>
        <p>These people proved they work at {company} and take requests here.</p>
        <div className="badges">{people.map((p) => (
          <Badge key={p.id} person={p}><button type="button" className={`btn${chosen?.id === p.id ? '' : ' solid'}`} aria-pressed={chosen?.id === p.id} onClick={() => onChoose(chosen?.id === p.id ? null : p)}>{chosen?.id === p.id ? 'Chosen' : `Ask ${firstName(p.name)}`}</button></Badge>
        ))}</div>
        <p>Or look for someone else on LinkedIn:</p>
      </>}
      <ul className="ways">
        <Way href={findPosts(company)} Icon={Megaphone} title="People who posted about referrals">Newest posts that mention {company} and referrals. Start here: someone may already be offering.</Way>
        <Way href={findTeam(company, title)} Icon={Users} title="Someone in the team">Searches for “{teamOf(title) || title}” at {company}.</Way>
        {college.trim() && <Way href={findSeniors(company, college)} Icon={GraduationCap} title="Seniors from your college">People from {college.trim()} at {company}.</Way>}
      </ul>
      <p className="muted">Ask an engineer, analyst or manager who would work with you. HR and interns usually cannot refer. Check that their profile says they work there now.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ 3. the note */

type Kind = 'full' | 'short';

function SendNote({ opening, listed, onSent }: { opening: Opening; listed: Referrer | null; onSent: (person: string) => void }) {
  const { me, reload } = useReferrals();
  const { busy, error, run } = useAction();
  const saved = useDetails();
  const mine = me?.student;
  // Someone who used an older version of this page already gave us these.
  const d = saved.name || !mine ? saved : { ...saved, name: mine.name, college: mine.college, batch: mine.batch, resume: mine.resumeUrl };
  const ready = d.name.trim().length > 1 && d.college.trim().length > 1 && isWebLink(d.resume);
  const [editing, setEditing] = useState(!ready);
  const draft = `note:${opening.roleId ?? opening.url}:${listed?.id ?? ''}:`;
  const [person, setPerson] = useDraft(`${draft}person`, '');
  const [email, setEmail] = useDraft(`${draft}email`, '');
  const [picked, setKind] = useDraft<Kind>(`${draft}kind`, 'full');
  const [edits, setEdits] = useDraft<Partial<Record<Kind | 'listed', string>>>(`${draft}edits`, {});
  const [left, setLeft] = useState<'mail' | 'copy' | null>(null);
  const [signing, setSigning] = useState(false);
  const [phone] = useState(() => window.matchMedia('(pointer: coarse)').matches);

  const kind = listed ? 'listed' : picked;
  const name = listed ? listed.name : person;
  const written = kind === 'short' ? shortNote(d, opening, name, d.proof) : fullMessage(d, opening, name, d.proof, { links: kind === 'full' });
  const text = edits[kind] ?? written;
  const max = { short: NOTE_MAX, listed: LISTED_MAX, full: 3000 }[kind];
  const set = (change: Partial<typeof saved>) => saveDetails({ ...d, ...change });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const link = e.currentTarget.elements.namedItem('resume') as HTMLInputElement | null;
    if (link && !isWebLink(link.value)) { link.setCustomValidity('Paste the full link to your resume.'); link.reportValidity(); return; }
    if (listed) {
      if (!me) { setSigning(true); return; }
      void run(async () => {
        await act('student.save', { name: d.name, batch: d.batch, college: d.college, resumeUrl: withHttps(d.resume), profileUrl: mine?.profileUrl ?? '' });
        await act('request.create', { referrerId: listed.id, jobTitle: opening.title, jobUrl: opening.url, note: text });
        await reload();
        onSent(firstName(listed.name));
      });
      return;
    }
    const by = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value');
    if (by === 'mail') {
      const about = subject(d, opening);
      if (phone) window.location.href = mailLink(email, about, text); else window.open(gmailLink(email, about, text), '_blank', 'noopener');
      setLeft('mail');
    } else void copy(text).then(() => setLeft('copy'));
  };
  const done = () => {
    addAsk({ title: opening.title, company: opening.company, url: opening.url, roleId: opening.roleId, slug: opening.slug, logo: opening.logo, person: person.trim() });
    onSent(firstName(person));
  };

  return (
    <>
      <form className="compose" onSubmit={submit}>
        <div className="form">
          {editing ? <>
            <div className="field"><label htmlFor="name">Your full name</label><input id="name" className="input" required minLength={2} maxLength={80} autoComplete="name" value={d.name} onChange={(e) => set({ name: e.target.value })} /></div>
            <div className="two">
              <div className="field"><label htmlFor="college">College</label><input id="college" className="input" required minLength={2} maxLength={120} value={d.college} onChange={(e) => set({ college: e.target.value })} /></div>
              <div className="field"><label htmlFor="batch">Graduation year</label><select id="batch" className="input" value={d.batch} onChange={(e) => set({ batch: Number(e.target.value) })}>{[...new Set([...BATCHES, d.batch])].sort().map((b) => <option key={b}>{b}</option>)}</select></div>
            </div>
            <div className="field"><label htmlFor="resume">Resume link</label><input id="resume" name="resume" className="input" required maxLength={600} inputMode="url" placeholder="drive.google.com/file/…" value={d.resume} onInput={(e) => e.currentTarget.setCustomValidity('')} onChange={(e) => set({ resume: e.target.value })} /><span className="hint">Let anyone with the link view it.</span></div>
          </> : <p className="note">{d.name.trim()}, {d.college.trim()}, {d.batch}. <button type="button" className="textlink" onClick={() => setEditing(true)}>Change my details</button></p>}
          <div className="field"><label htmlFor="proof">One thing you did that fits this role</label><textarea id="proof" className="input" style={{ minHeight: '5.5rem' }} required minLength={15} maxLength={300} value={d.proof} onChange={(e) => set({ proof: e.target.value })} placeholder="I built a payments dashboard in React that 300 students used." /></div>
          {!listed && <div className="two">
            <div className="field"><label htmlFor="person">Their first name</label><input id="person" className="input" required maxLength={60} autoComplete="off" value={person} onChange={(e) => setPerson(e.target.value)} /></div>
            {picked === 'full' && <div className="field"><label htmlFor="to">Their email, if they shared it</label><input id="to" className="input" type="email" maxLength={200} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></div>}
          </div>}
        </div>
        <div className="letter">
          {!listed && <div className="chips" role="group" aria-label="Which note">
            <button type="button" className="chip" aria-pressed={picked === 'full'} onClick={() => { setKind('full'); setLeft(null); }}>Email or message</button>
            <button type="button" className="chip" aria-pressed={picked === 'short'} onClick={() => { setKind('short'); setLeft(null); }}>LinkedIn invite</button>
          </div>}
          {kind === 'full' && <p className="subject"><span className="muted">Subject</span> {subject(d, opening)}</p>}
          <label className="sr" htmlFor="text">Your note</label>
          <textarea id="text" className={`input ${kind}`} required minLength={40} maxLength={max} value={text} onChange={(e) => setEdits({ ...edits, [kind]: e.target.value })} />
          <p className="muted small">
            {kind === 'short' ? `${text.length} of ${NOTE_MAX} letters, the most a free LinkedIn account can add to an invite. ` : kind === 'listed' ? `${firstName(name)} also gets your resume and the job link, and your email only after saying yes. ` : 'You can edit this before it goes. '}
            {edits[kind] !== undefined && <button type="button" className="textlink" onClick={() => setEdits({ ...edits, [kind]: undefined })}>Write it again for me</button>}
          </p>
          {error && <p className="note bad" role="alert">{error}</p>}
          <div className="actions">
            {listed ? <button className="btn solid" disabled={busy || (signing && !me)}>{busy ? 'Sending…' : `Send to ${firstName(listed.name)}`}</button>
              : kind === 'full' ? <><button className="btn solid" value="mail">{phone ? 'Open in my email app' : 'Open in Gmail'}</button><button className="btn" value="copy">Copy</button></>
                : <button className="btn solid" value="copy">Copy the note</button>}
          </div>
          {left && !listed && (
            <div className="note good" role="status">
              <p><b>{left === 'copy' ? 'Copied. Paste it to them on LinkedIn.' : 'Your email is ready. Press send there.'}</b> Come back when it is sent, and we will remind you here to follow up in a week.</p>
              <div className="actions" style={{ marginTop: '0.75rem' }}><button type="button" className="btn small solid" onClick={done}>I sent it</button><button type="button" className="btn small" onClick={() => setLeft(null)}>Not yet</button></div>
            </div>
          )}
        </div>
      </form>
      {listed && signing && !me && <div className="panel stack" style={{ marginTop: '1.5rem' }}><h3>Confirm your email first</h3><p className="muted">{firstName(listed.name)}’s answer goes there. After this, press send again.</p><SignIn /></div>}
    </>
  );
}

/* ------------------------------------------------------------------ what was sent */

function AskItem({ a, now }: { a: Ask; now: number }) {
  const { name } = useDetails();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const due = isDue(a, now);
  const who = firstName(a.person) || 'someone';
  const again = followUp(name, a, a.person);
  return (
    <li className="item">
      <header><h3>{a.title}, {a.company}</h3><span className={`state ${a.yes ? 'accepted' : due ? 'due' : ''}`}>{a.yes ? 'Said yes' : due ? 'Time to follow up' : a.followedAt ? 'Followed up' : 'Waiting'}</span></header>
      <p className="muted">You asked {who} {ago(a.at, now)}.{a.followedAt && !a.yes && ` You followed up ${ago(a.followedAt, now)}. If it stays quiet, ask someone else.`}{a.yes && ' Apply through the link or code they give you, so the referral counts.'}</p>
      {open && <div className="stack" style={{ gap: '0.75rem' }}><blockquote>{again}</blockquote><div className="actions"><button type="button" className="btn small solid" onClick={() => void copy(again).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy'}</button><button type="button" className="btn small" onClick={() => { changeAsk(a.id, { followedAt: new Date().toISOString() }); setOpen(false); }}>I sent it</button></div></div>}
      <div className="actions">
        {!a.yes && <button type="button" className="btn small" onClick={() => changeAsk(a.id, { yes: true })}>They said yes</button>}
        {!a.yes && !open && <button type="button" className={`btn small${due ? ' tint' : ''}`} onClick={() => { setCopied(false); setOpen(true); }}>Follow up</button>}
        {!a.yes && <button type="button" className="btn small" onClick={() => { setQuery({ role: null, company: null, again: a.id }); toSteps(); }}>Ask someone else</button>}
        <button type="button" className="textlink" onClick={() => removeAsk(a.id)}>Remove<span className="sr"> {a.title}, {a.company}</span></button>
      </div>
    </li>
  );
}

const STATUS: Record<RequestStatus, string> = { sent: 'Waiting', accepted: 'Said yes', referred: 'Referred', declined: 'Said no', withdrawn: 'Withdrawn', expired: 'No answer in 7 days' };

function SentItem({ r, now }: { r: SentRequest; now: number }) {
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  return (
    <li className="item">
      <header><h3>{r.jobTitle}, {r.company}</h3><span className={`state ${r.status}`}>{STATUS[r.status]}</span></header>
      <p className="muted">You asked {r.referrerName}, {r.referrerTitle}, {ago(r.createdAt, now)}.{r.status === 'sent' && ` ${closes(r.expiresAt, now)}.`}</p>
      {r.reply && <blockquote>{r.reply}</blockquote>}
      {error && <p className="note bad" role="alert">{error}</p>}
      {reporting ? (
        <form className="form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await act('report', { referrerId: r.referrerId, reason }); setReporting(false); await reload(); }); }}>
          <div className="field"><label htmlFor={`why-${r.id}`}>What happened?</label><textarea id={`why-${r.id}`} className="input" required minLength={10} maxLength={600} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: asked for money, or does not work there." /></div>
          <div className="actions"><button className="btn small solid" disabled={busy}>Send report</button><button type="button" className="btn small" onClick={() => setReporting(false)}>Cancel</button></div>
        </form>
      ) : (
        <div className="actions">
          {(r.status === 'sent' || r.status === 'accepted') && <button type="button" className="btn small" disabled={busy} onClick={() => void run(async () => { await act('request.move', { id: r.id, status: 'withdrawn' }); await reload(); })}>Withdraw</button>}
          {r.reported ? <span className="muted">You reported this person. We are looking into it.</span> : <button type="button" className="textlink" onClick={() => setReporting(true)}>Report</button>}
        </div>
      )}
    </li>
  );
}

function Account() {
  const { me, reload } = useReferrals();
  const { busy, error, run } = useAction();
  if (!me) return null;
  return (
    <div className="stack" style={{ gap: '0.625rem' }}>
      <p className="muted">Signed in as {me.email}. <button type="button" className="textlink" disabled={busy} onClick={() => void run(async () => { await signOut(); await reload(); })}>Sign out</button></p>
      {me.watches.map((w) => <p key={w.companySlug} className="muted">We email you when someone from {w.company} joins. <button type="button" className="textlink" disabled={busy} onClick={() => void run(async () => { await act('watch', { company: w.company, on: false }); await reload(); })}>Stop</button></p>)}
      {error && <p className="note bad" role="alert">{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ the page */

export default function Referrals() {
  const { referrers, me } = useReferrals();
  const { feed } = useFeed();
  const { query } = useRoute();
  const now = useNow();
  const asks = useAsks();
  const [own, setOwn] = useDraft<Opening | null>('role', null);
  const [chosen, setChosen] = useDraft<string | null>('chosen', null);
  const [sent, setSent] = useState<string | null>(null);

  const roleId = query.get('role');
  const live = feed?.jobs.find((j) => j.id === roleId && j.company);
  const before = asks.find((a) => a.id === query.get('again'));
  const opening: Opening | null = live ? openingOf(live) : before ?? own;
  const slug = query.get('company');
  const known = slug ? referrers.find((r) => r.companySlug === slug)?.company ?? feed?.jobs.find((j) => j.companySlug === slug)?.company : null;

  const people = opening ? referrers.filter((r) => r.slotsLeft > 0 && (r.companySlug === opening.slug || r.company.toLowerCase() === opening.company.toLowerCase())) : [];
  const listed = people.find((p) => p.id === chosen) ?? null;
  const pick = (o: Opening) => { setSent(null); const same = feed?.jobs.find((j) => j.company?.toLowerCase() === o.company.toLowerCase()); setOwn(o.roleId ? null : { ...o, slug: same?.companySlug, logo: same?.logo }); setQuery({ role: o.roleId, company: null, again: null }); toSteps(); };
  const reset = () => { setOwn(null); setQuery({ role: null, company: null, again: null }); };
  const finish = (person: string) => { setSent(person); setChosen(null); forgetDrafts('note:'); reset(); window.scrollTo(0, 0); };
  const count = asks.length + (me?.sent.length ?? 0);

  const history = count > 0 && (
    <section><h2>People you asked</h2><ul style={{ marginTop: '1rem' }}>
      {[...asks].sort((a, b) => Number(isDue(b, now)) - Number(isDue(a, now))).map((a) => <AskItem key={a.id} a={a} now={now} />)}
      {me?.sent.map((r) => <SentItem key={r.id} r={r} now={now} />)}
    </ul></section>
  );

  return (
    <>
      <section className="band"><div className="wrap pagehead">
        <h1>Get referred by someone in the team</h1>
        <p>Pick a role, find the right person, send the note we write for you. It goes from your own email or LinkedIn, so the reply comes straight to you.</p>
      </div></section>
      <div className="wrap page stack wide">
        {sent !== null && !opening && <p className="note good" role="status"><b>{sent ? `${sent} has your note.` : 'Your note is sent.'}</b> Give it a week. Meanwhile, ask someone else for another role you want.</p>}
        {!opening && history}
        <div className="steps" id="steps">
          <Step n={1} title={opening ? 'Your role' : count ? 'Ask for another role' : 'Pick a role'} aside={opening && <button type="button" className="textlink" onClick={reset}>Change</button>}>
            {roleId && feed && !live && <p className="note" style={{ marginBottom: '1rem' }}>That role has closed. Pick another one.</p>}
            {opening
              ? <div className="chosen"><Mark name={opening.company} slug={opening.slug} logo={opening.logo} /><p><b>{opening.title}</b><span className="muted">{opening.company}</span></p></div>
              : roleId && !feed ? <p className="muted">Loading the role…</p> : <PickRole key={known ?? ''} onPick={pick} startWith={slug && known ? { slug, name: known } : null} />}
          </Step>
          {opening && <Step n={2} title={`Find someone at ${opening.company}`}><FindPerson opening={opening} people={people} chosen={listed} onChoose={(p) => setChosen(p?.id ?? null)} /></Step>}
          {opening && <Step n={3} title={listed ? `Send it to ${firstName(listed.name)}` : 'Send them this note'}><SendNote key={`${opening.roleId ?? opening.url}${listed?.id ?? ''}`} opening={opening} listed={listed} onSent={finish} /></Step>}
          {!opening && <Step later n={2} title="Find someone in that team"><p className="muted">We open the right LinkedIn search for you.</p></Step>}
          {!opening && <Step later n={3} title="Send them a note"><p className="muted">We write it from your details. Nothing goes out until you press send.</p></Step>}
        </div>

        {opening && history}
        <div className="stack prose" style={{ gap: '0.75rem' }}>
          <p className="muted">A referral gets your resume read. It does not promise an interview. Never pay anyone for one.</p>
          <p className="muted">Quiet after {WAIT_DAYS} days? Follow up once, then ask the next person. What you type here stays on this device unless you send it.</p>
          <p className="muted">Work at a company? <Link className="textlink" to="/refer">Take referral requests here</Link>.</p>
          <Account />
        </div>
      </div>
    </>
  );
}
