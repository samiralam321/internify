import { useState, type FormEvent } from 'react';
import { Badge } from '../components/Badge';
import { SignIn } from '../components/SignIn';
import { act, useAction, useReferrals } from '../lib/api';
import { signOut } from '../lib/backup';
import { ago, closes, plural, useNow } from '../lib/format';
import { Link } from '../lib/router';
import type { InboxRequest, Me } from '../types/live';

function Profile({ me, onDone }: { me: Me; onDone: () => void }) {
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  const r = me.referrer;
  const [today] = useState(() => new Date().toISOString());
  const [f, setF] = useState({ name: r?.name ?? '', title: r?.title ?? '', company: r?.company ?? me.work.name ?? '', helpsWith: r?.helpsWith ?? '', weeklySlots: r?.weeklySlots ?? 3, accepting: r?.accepting ?? true });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: k === 'weeklySlots' ? Number(e.target.value) : e.target.value });
  const known = me.work.kind === 'known';
  const save = (e: FormEvent) => { e.preventDefault(); void run(async () => { await act('referrer.save', f); await reload(); onDone(); }); };
  return (
    <div className="split">
      <form className="form panel" onSubmit={save}>
        <h2>{r ? 'Edit your badge' : 'Your badge'}</h2>
        <div className="two">
          <div className="field"><label htmlFor="rn">Name students see</label><input id="rn" className="input" required minLength={2} maxLength={80} value={f.name} onChange={set('name')} /></div>
          <div className="field"><label htmlFor="rt">Your job title</label><input id="rt" className="input" required minLength={2} maxLength={80} value={f.title} onChange={set('title')} /></div>
        </div>
        <div className="field"><label htmlFor="rc">Company</label><input id="rc" className="input" required minLength={2} maxLength={80} readOnly={known} value={f.company} onChange={set('company')} />
          <span className="hint">{known ? `Set by your ${me.work.domain} address.` : `We do not know ${me.work.domain} yet, so we check it before listing you.`}</span></div>
        <div className="field"><label htmlFor="rh">What you can refer for</label><textarea id="rh" className="input" required minLength={5} maxLength={280} value={f.helpsWith} onChange={set('helpsWith')} placeholder="For example: SDE and data interns in Bengaluru, batch of 2027 and 2028." /></div>
        <div className="field"><label htmlFor="rs">Most requests in a week</label><select id="rs" className="input" value={f.weeklySlots} onChange={set('weeklySlots')}>{[...new Set([1, 2, 3, 5, 10, 20, f.weeklySlots])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
        <label className="check"><input type="checkbox" checked={f.accepting} onChange={(e) => setF({ ...f, accepting: e.target.checked })} />List me and accept requests</label>
        {error && <p className="note bad" role="alert">{error}</p>}
        <div className="actions"><button className="btn solid" disabled={busy}>{busy ? 'Saving…' : r ? 'Save changes' : 'Start referring'}</button>{r && <button type="button" className="btn" onClick={onDone}>Cancel</button>}</div>
      </form>
      <Badge person={{ name: f.name || 'Your name', title: f.title || 'Your title', company: f.company || 'Your company', companySlug: me.work.slug ?? '', domain: me.work.domain, helpsWith: f.helpsWith || 'What you can refer for appears here.', verifiedAt: r?.verifiedAt ?? today }} />
    </div>
  );
}

/** Shows where a student's link leads before it is opened. */
function Outside({ href, children }: { href: string; children: string }) {
  const host = URL.canParse(href) ? new URL(href).hostname.replace(/^www\./, '') : '';
  return <a className="btn small" href={href} target="_blank" rel="noopener noreferrer nofollow">{children}{host && <span className="muted host">{host}</span>}</a>;
}

function Incoming({ q, now }: { q: InboxRequest; now: number }) {
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  const [reply, setReply] = useState('');
  const move = (status: string) => void run(async () => { await act('request.move', { id: q.id, status, reply }); setReply(''); await reload(); });
  const s = q.student;
  return (
    <li className="item">
      <header><h3>{s.name} for {q.jobTitle}</h3><span className="muted">{ago(q.createdAt, now)}{q.status === 'sent' && `. ${closes(q.expiresAt, now)}`}</span></header>
      <p className="muted">{s.college}, batch of {s.batch}</p>
      {q.note && <blockquote>{q.note}</blockquote>}
      <div className="actions">
        {s.resumeUrl && <Outside href={s.resumeUrl}>Resume</Outside>}
        {s.profileUrl && <Outside href={s.profileUrl}>Profile</Outside>}
        {s.resumeUrl && <Outside href={q.jobUrl}>Job opening</Outside>}
        {q.studentEmail && <a className="textlink" href={`mailto:${q.studentEmail}`}>{q.studentEmail}</a>}
      </div>
      {(q.status === 'sent' || q.status === 'accepted') && <>
        <div className="field"><label htmlFor={`re-${q.id}`}>Message to {s.name} (optional)</label><input id={`re-${q.id}`} className="input" maxLength={500} value={reply} onChange={(e) => setReply(e.target.value)} /></div>
        {error && <p className="note bad" role="alert">{error}</p>}
        <div className="actions">
          {q.status === 'sent' && <button type="button" className="btn small solid" disabled={busy} onClick={() => move('accepted')}>I will refer them</button>}
          {q.status === 'accepted' && <button type="button" className="btn small solid" disabled={busy} onClick={() => move('referred')}>I submitted the referral</button>}
          <button type="button" className="btn small" disabled={busy} onClick={() => move('declined')}>{q.status === 'sent' ? 'Decline' : 'I cannot after all'}</button>
        </div>
      </>}
    </li>
  );
}

function Desk({ me }: { me: Me }) {
  const r = me.referrer!;
  const now = useNow();
  const [editing, setEditing] = useState(false);
  if (editing) return <Profile me={me} onDone={() => setEditing(false)} />;
  const groups = [
    { title: 'Waiting for you', list: me.inbox.filter((q) => q.status === 'sent'), empty: 'No open requests. We email you when one arrives.' },
    { title: 'To submit', list: me.inbox.filter((q) => q.status === 'accepted') },
    { title: 'Done', list: me.inbox.filter((q) => !['sent', 'accepted'].includes(q.status)) },
  ];
  return (
    <div className="split">
      <div className="stack wide">
        {r.review === 'pending' && <p className="note">Your mailbox is confirmed. A person checks this badge before you are listed, and we email you when it is done. Student requests stay hidden until then.</p>}
        {r.review === 'blocked' && <p className="note bad">You are not listed because we could not confirm this profile, or students reported it.</p>}
        {!r.fresh && <p className="note bad">It has been over 90 days since you confirmed your mailbox. Sign out and sign in again to be listed.</p>}
        {groups.map((g) => (g.list.length > 0 || g.empty) && <section key={g.title}><h2>{g.title}</h2>{g.list.length ? <ul style={{ marginTop: '1rem' }}>{g.list.map((q) => <Incoming key={q.id} q={q} now={now} />)}</ul> : <p className="muted" style={{ marginTop: '0.75rem' }}>{g.empty}</p>}</section>)}
      </div>
      <div className="stack">
        <Badge person={r}><p className="muted">{r.accepting ? `${plural(r.usedThisWeek, 'request')} of ${r.weeklySlots} this week` : 'Hidden. You are not taking requests.'}</p><button type="button" className="btn" onClick={() => setEditing(true)}>Edit badge</button></Badge>
        <Account me={me} />
      </div>
    </div>
  );
}

function Account({ me }: { me: Me }) {
  const { reload } = useReferrals();
  const { busy, error, run } = useAction();
  return (
    <div className="stack" style={{ gap: '0.625rem' }}>
      <p className="muted">Signed in as {me.email}</p>
      {error && <p className="note bad" role="alert">{error}</p>}
      <div className="actions"><button type="button" className="btn small" disabled={busy} onClick={() => void run(async () => { await signOut(); await reload(); })}>Sign out</button>{me.admin && <Link className="textlink" to="/review">Review queue</Link>}</div>
    </div>
  );
}

export default function Refer() {
  const { enabled, me, error, reload } = useReferrals();
  const personal = me && (me.work.kind === 'personal' || me.work.kind === 'campus');
  return (
    <>
      <section className="band"><div className="wrap pagehead">
        <h1>{me?.referrer ? `Your ${me.referrer.company} desk` : 'Refer students from your company'}</h1>
        <p>{me?.referrer ? 'Read the resume, answer in one tap, and submit the referral in your company’s own system.' : 'You set how many requests you get in a week. Each one comes with a resume, a real opening and a reason. Your email stays hidden.'}</p>
      </div></section>
      <div className="wrap page">
        {enabled === null && (error ? <div className="empty"><h2>We could not load this page</h2><p>{error}</p><button type="button" className="btn solid" onClick={() => void reload()}>Try again</button></div> : <p className="muted">Loading…</p>)}
        {enabled === false && <div className="empty"><h2>Referrals open soon</h2><p>The email check is not switched on yet. Come back in a few days.</p></div>}
        {enabled && !me && (
          <div className="split">
            <div className="panel stack"><h2>Confirm where you work</h2><SignIn work /></div>
            <div className="stack">
              <h3>What you agree to</h3>
              <p>Refer people you would stand behind. Read the resume first, and say no when it does not fit.</p>
              <p>Never take money or gifts for a referral. Follow your company’s own referral rules.</p>
              <p className="muted">After three reports you are taken off the list until we have looked.</p>
            </div>
          </div>
        )}
        {enabled && personal && <div className="empty"><h2>Use your company email</h2><p>You are signed in as {me.email}. {me.work.kind === 'campus' ? 'A college address' : 'A personal address'} cannot show where you work, so it can ask for referrals but not give them.</p><Account me={me} /></div>}
        {enabled && me && !personal && (me.referrer ? <Desk me={me} /> : <div className="stack"><Profile me={me} onDone={() => window.scrollTo(0, 0)} /><Account me={me} /></div>)}
      </div>
    </>
  );
}
