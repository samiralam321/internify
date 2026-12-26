import { ArrowUpRight, ChevronRight, CircleSlash, Handshake, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type RefObject } from 'react';
import { FitCheck } from '../components/FitCheck';
import { GetReady } from '../components/GetReady';
import { HeardBack } from '../components/HeardBack';
import { Backup, Reminders } from '../components/Keep';
import { Mark } from '../components/Mark';
import { Replies } from '../components/Proof';
import { Sheet } from '../components/Sheet';
import { OPPORTUNITIES } from '../data/opportunities';
import { useAbout } from '../lib/about';
import { useFeed } from '../lib/api';
import { leftToApply } from '../lib/applied';
import { tick, useMedia } from '../lib/device';
import { ago, clock, closes, daysApart, nearDay, plural, shortDate, useNow } from '../lib/format';
import { batchText, KIND, payText } from '../lib/role';
import { useDraft } from '../lib/place';
import { Link, closeLayer, setQuery, useRoute } from '../lib/router';
import { say } from '../lib/snack';
import { STAGES, STAGE_LABEL, importOldSaves, put, track, untrack, useTracker, type Stage, type Tracked } from '../lib/tracker';
import type { LiveRole } from '../types/live';

const HINT: Record<Stage, string> = {
  saved: 'Tap the bookmark on any role to keep it here.',
  applied: 'When you come back from applying, we ask if you did.',
  interview: 'Move a role here when they call you.',
  offer: 'Hope to see one here soon.',
};
/** What usually happens next. A saved role has Apply instead. */
const NEXT: Partial<Record<Stage, { to: Stage; label: string }>> = {
  applied: { to: 'interview', label: 'Got an interview' },
  interview: { to: 'offer', label: 'Got an offer' },
};
const QUIET_DAYS = 14;
const SOON = 3 * 86_400_000;

/** A tracked role with what the live list knows about it now. */
interface Entry { item: Tracked; job?: LiveRole; gone: boolean; left: number; meet: number }

function standing({ item, gone, left, meet }: Entry, now: number): { text: string; soon?: boolean; more?: string } {
  if (item.ended) return { text: `${item.stage === 'interview' ? 'After an interview, ' : ''}${ago(item.ended, now)}` };
  if (item.stage === 'saved') {
    if (item.deadline) return left < 0 ? { text: `Closed ${shortDate(item.deadline)}` } : { text: closes(item.deadline, now), soon: left < SOON };
    return { text: gone ? 'No longer in the live list' : `Saved ${ago(item.at, now)}` };
  }
  if (item.stage === 'applied') return { text: `Applied ${ago(item.at, now)}`, more: daysApart(item.at, now) >= QUIET_DAYS ? 'Time to follow up' : undefined };
  if (item.stage === 'interview' && item.meet) return meet < now ? { text: `Interviewed ${ago(item.meet, now)}` } : { text: `Interview ${nearDay(item.meet, now)}, ${clock(item.meet)}` };
  return { text: `${STAGE_LABEL[item.stage]} ${ago(item.at, now)}`, more: item.stage === 'interview' ? 'Add the date' : undefined };
}

function summary(entries: Entry[], now: number) {
  const of = (s: Stage) => entries.filter((e) => e.item.stage === s);
  const closing = of('saved').filter((e) => e.left >= 0 && e.left < SOON).length;
  if (closing) return `${plural(closing, 'saved role closes', 'saved roles close')} within 3 days.`;
  const [next] = of('interview').filter((e) => e.meet > now).sort((a, b) => a.meet - b.meet);
  if (next?.item.meet) return `Next interview ${nearDay(next.item.meet, now)}, ${clock(next.item.meet)}${next.item.company && `, at ${next.item.company}`}.`;
  if (of('interview').length) return `${plural(of('interview').length, 'interview')} in progress.`;
  if (of('applied').length) return `${plural(of('applied').length, 'application is', 'applications are')} waiting for a reply.`;
  if (of('offer').length) return `${plural(of('offer').length, 'offer')} in hand. Well done.`;
  if (!entries.length) return 'Nothing is open right now. The next one is a tap away.';
  return `${plural(entries.length, 'role')} saved. Apply while they are open.`;
}

const move = (item: Tracked, to: Stage) => {
  tick();
  track(item, to);
  say(`Moved to ${STAGE_LABEL[to]}`, { label: 'Undo', run: () => put(item) });
};

/** Rows and cards slide to their new place when one moves, so it is clear where it went. */
function useSlide(box: RefObject<HTMLElement | null>, droppedRef: RefObject<string | null>) {
  const before = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const root = box.current;
    const after = new Map<string, { x: number; y: number }>();
    if (root) {
      const o = root.getBoundingClientRect();
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      for (const el of root.querySelectorAll<HTMLElement>('[data-id]')) {
        const id = el.dataset.id as string;
        // Its place in the layout, not where a slide still under way shows it.
        el.getAnimations().forEach((a) => { if (a.id === 'slide') a.cancel(); });
        const r = el.getBoundingClientRect();
        const at = { x: r.left - o.left, y: r.top - o.top };
        after.set(id, at);
        const was = before.current.get(id);
        if (!was || calm || id === droppedRef.current) continue;
        const [dx, dy] = [was.x - at.x, was.y - at.y];
        if (Math.abs(dx) + Math.abs(dy) < 2) continue;
        const zIndex = Math.abs(dx) > 2 ? 2 : 1;
        el.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex }, { transform: 'none', zIndex }], { id: 'slide', duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
      }
      droppedRef.current = null;
    }
    before.current = after;
  });
}

function Item({ entry, now, board, onDrag }: { entry: Entry; now: number; board: boolean; onDrag: (id: string | null) => void }) {
  const { item } = entry;
  const open = () => setQuery({ item: item.id }, { layer: true });
  const next = item.ended ? undefined : NEXT[item.stage];
  const { text, soon, more } = standing(entry, now);
  const over = entry.gone || entry.left < 0;
  return (
    <li className="tracked" data-id={item.id} draggable={board}
      onClick={(e) => { if (e.target instanceof Element && !e.target.closest('a, button')) open(); }}
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', item.id); e.dataTransfer.effectAllowed = 'move'; onDrag(item.id); }}
      onDragEnd={() => onDrag(null)}>
      <Mark name={item.company || item.title} slug={item.slug} logo={item.logo} />
      <div className="what">
        <button type="button" className="name" onClick={open}>{item.title}</button>
        {item.company && <p>{item.company}</p>}
        <p className={soon ? 'soon' : 'when'}>{text}{more && <b>{more}</b>}</p>
      </div>
      <ChevronRight className="go" size={20} aria-hidden="true" />
      {item.stage === 'saved' && !item.ended && !over && <div className="next"><a className="btn small" href={item.url} target="_blank" rel="noopener noreferrer" onClick={() => leftToApply(item)}>Apply<ArrowUpRight size={16} aria-hidden="true" /><span className="sr"> for {item.title}</span></a></div>}
      {next && <div className="next"><button type="button" className="btn small" onClick={() => move(item, next.to)}>{next.label}<span className="sr"> for {item.title}</span></button></div>}
    </li>
  );
}

/** The value a date and time field wants, in the person's own time. */
function forInput(iso?: string | null) {
  const t = iso ? Date.parse(iso) : NaN;
  return t > 0 ? new Date(t - new Date(t).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '';
}

/** Yearly programs are not jobs with a page of their own, so there is nothing to prepare from or count. */
const PROGRAMS = new Set(OPPORTUNITIES.map((p) => p.id));

/** What is known about the job itself. */
function AboutJob({ item, wanted }: { item: Tracked; wanted: boolean }) {
  const about = useAbout(item.id);
  return <>{wanted && <GetReady id={item.id} about={about} />}<Replies about={about} company={item.company} /></>;
}

function Details({ entry, now, onStage }: { entry: Entry; now: number; onStage: (s: Stage) => void }) {
  const { item, job } = entry;
  const first = useRef(item);
  const field = useId();
  const at = STAGES.indexOf(item.stage);
  const { text, soon, more } = standing(entry, now);
  const choose = (s: Stage) => {
    tick();
    // Going back to where it was keeps the day it got there.
    if (s === first.current.stage) put({ ...item, stage: s, at: first.current.at, ended: null }); else track(item, s);
    onStage(s);
  };
  const no = () => {
    tick();
    put({ ...item, ended: new Date().toISOString() });
    closeLayer('item');
    say('Moved to Not selected', { label: 'Undo', run: () => put(item) });
  };
  const remove = () => {
    tick();
    untrack(item.id);
    closeLayer('item');
    say('Removed from your tracker', { label: 'Undo', run: () => put(item) });
  };
  return (
    <div className="roledetail">
      <div className="body">
        <header>
          <Mark name={item.company || item.title} slug={item.slug} logo={item.logo} />
          <div>
            <h2 id="tracked-title">{item.title}</h2>
            <p className="muted">{[item.company, job && KIND[job.kind], job?.location].filter(Boolean).join(' · ')}</p>
          </div>
        </header>
        <fieldset className="stageline">
          <legend>Where does it stand?</legend>
          {STAGES.map((s, i) => (
            <label key={s} className={i <= at ? 'done' : undefined}>
              <input type="radio" name="stage" checked={item.stage === s} onChange={() => choose(s)} />
              <span>{STAGE_LABEL[s]}</span>
            </label>
          ))}
        </fieldset>
        {item.ended && <p className="note">Not selected this time.</p>}
        {!item.ended && item.stage === 'interview' && (
          <div className="field">
            <label htmlFor={field}>When is the interview?</label>
            <input id={field} className="input" type="datetime-local" value={forInput(item.meet)} onChange={(e) => { const t = Date.parse(e.target.value); if (!e.target.value || t > 0) put({ ...item, meet: e.target.value ? new Date(t).toISOString() : null }); }} />
          </div>
        )}
        {!item.ended && item.stage !== 'interview' && !(item.deadline && item.stage === 'saved') && <p className="when">{text}{more && <b>{more}</b>}</p>}
        {(job || item.deadline) && <dl>
          {job && <div><dt>Pay</dt><dd>{payText(job)}</dd></div>}
          {job && <div><dt>Batch</dt><dd>{batchText(job)}</dd></div>}
          {item.deadline && <div className="full"><dt>Last date</dt><dd className={soon ? 'soon' : undefined}>{shortDate(item.deadline)}{item.stage === 'saved' && !item.ended && entry.left >= 0 && !text.endsWith(shortDate(item.deadline)) && `. ${text}`}</dd></div>}
        </dl>}
        {item.stage === 'saved' && !item.ended && job?.kind !== 'challenge' && <FitCheck key={item.id} id={item.id} title={item.title} batches={job?.batches} applyUrl={job?.applyUrl} />}
        {!PROGRAMS.has(item.id) && job?.kind !== 'challenge' && <AboutJob item={item} wanted={!item.ended && item.stage !== 'offer'} />}
        <div className="actions">
          {!item.ended && job?.company && job.kind !== 'challenge' && <Link className="btn small" to={`/referrals?role=${job.id}`}><Handshake size={16} aria-hidden="true" />Get referred</Link>}
          {item.ended && <button type="button" className="btn small" onClick={() => { tick(); put({ ...item, ended: null }); }}><RotateCcw size={16} aria-hidden="true" />Still in the running</button>}
          {!item.ended && (item.stage === 'applied' || item.stage === 'interview') && <button type="button" className="btn small" onClick={no}><CircleSlash size={16} aria-hidden="true" />Not selected</button>}
          <button type="button" className="btn small danger" onClick={remove}><Trash2 size={16} aria-hidden="true" />Remove</button>
        </div>
      </div>
      <div className="foot-actions">
        <a className="btn solid" href={item.url} target="_blank" rel="noopener noreferrer" onClick={() => leftToApply(item)}>{item.stage === 'saved' && !item.ended ? 'Apply' : 'Open the posting'}<ArrowUpRight size={18} aria-hidden="true" /></a>
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="wrap page firststeps">
      <h2>Start by saving a role</h2>
      <ol>{STAGES.map((s) => <li key={s}><b>{STAGE_LABEL[s]}</b><p>{HINT[s]}</p></li>)}</ol>
      <div className="actions"><Link className="btn solid" to="/">Find live roles</Link><Link className="btn" to="/programs">Yearly programs</Link></div>
      <Backup empty />
    </div>
  );
}

export default function Tracker() {
  const items = useTracker();
  const { feed } = useFeed();
  const { query } = useRoute();
  const now = useNow();
  const board = useMedia('(min-width: 62rem)');
  // The stage last looked at, so returning to the tab finds it again.
  const [picked, look] = useDraft<Stage | null>('stage', null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const droppedRef = useRef<string | null>(null);
  useEffect(() => importOldSaves(OPPORTUNITIES), []);
  useSlide(box, droppedRef);

  const all = useMemo(() => {
    const jobs = new Map(feed?.jobs.map((j) => [j.id, j]));
    const whole = Boolean(feed?.sources.every((s) => s.ok));
    return Object.values(items).map((item): Entry => {
      const job = jobs.get(item.id);
      return { item, job, gone: whole && !job && !PROGRAMS.has(item.id), left: item.deadline ? Date.parse(item.deadline) - now : Infinity, meet: item.meet ? Date.parse(item.meet) : Infinity };
    });
  }, [items, feed, now]);
  const entries = all.filter((e) => !e.item.ended);
  const ended = all.filter((e) => e.item.ended).sort((a, b) => String(b.item.ended).localeCompare(String(a.item.ended)));

  const listOf = (stage: Stage) => {
    // Saved roles: what closes first comes first, and what is over goes last.
    if (stage === 'interview') { const key = (e: Entry) => (e.meet < now ? 1e15 - e.meet : e.meet); return entries.filter((e) => e.item.stage === stage).sort((a, b) => (key(a) === key(b) ? 0 : key(a) - key(b)) || b.item.at.localeCompare(a.item.at)); }
    const rank = (e: Entry) => (stage !== 'saved' ? 0 : e.gone || e.left < 0 ? 2 : e.left < Infinity ? 0 : 1);
    return entries.filter((e) => e.item.stage === stage)
      .sort((a, b) => rank(a) - rank(b) || (stage === 'saved' && rank(a) === 0 ? a.left - b.left : 0) || b.item.at.localeCompare(a.item.at));
  };
  const stage = picked ?? STAGES.find((s) => entries.some((e) => e.item.stage === s)) ?? 'saved';
  const opened = all.find((e) => e.item.id === query.get('item'));

  const drop = (e: DragEvent, to: Stage) => {
    e.preventDefault();
    setOver(null);
    setDragging(null); // the card changes lanes, so its own dragend never comes
    const item = items[e.dataTransfer.getData('text/plain')];
    if (!item || item.stage === to) return;
    droppedRef.current = item.id;
    move(item, to);
  };
  const row = (e: Entry) => <Item key={e.item.id} entry={e} now={now} board={board} onDrag={setDragging} />;

  return (
    <>
      <section className="band">
        <div className="wrap pagehead trackhead">
          <h1>Your applications</h1>
          <p>{all.length ? summary(entries, now) : 'From the first save to the offer, in one place.'}</p>
          {all.length > 0 && !board && (
            <fieldset className="picker stages">
              <legend className="sr">Show one stage</legend>
              {STAGES.map((s) => {
                const n = listOf(s).length;
                return <label key={s}><input type="radio" name="show" checked={stage === s} onChange={() => look(s)} aria-label={`${STAGE_LABEL[s]}, ${n}`} /><span><b>{n}</b>{STAGE_LABEL[s]}</span></label>;
              })}
            </fieldset>
          )}
        </div>
      </section>
      {!all.length ? <Empty /> : (
        <div className="wrap page trackpage" ref={box}>
          <HeardBack items={all.map((e) => e.item).filter((t) => !PROGRAMS.has(t.id))} now={now} />
          {board ? (
            <div className="lanes">{STAGES.map((s) => {
              const list = listOf(s);
              return (
                <section key={s} aria-label={STAGE_LABEL[s]} className={`${over === s ? 'over' : ''}${dragging ? ' ready' : ''}`}
                  onDragOver={(e) => { if (dragging) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(s); } }}
                  onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); }}
                  onDrop={(e) => drop(e, s)}>
                  <h2>{STAGE_LABEL[s]}<span>{list.length}</span></h2>
                  {list.length ? <ul>{list.map(row)}</ul> : <p className="hint">{HINT[s]}</p>}
                </section>
              );
            })}</div>
          ) : (
            <section aria-label={STAGE_LABEL[stage]}>
              {listOf(stage).length ? <ul className="tracklist">{listOf(stage).map(row)}</ul> : <div className="empty"><h2>Nothing in {STAGE_LABEL[stage]} yet</h2><p>{HINT[stage]}</p>{stage === 'saved' && <Link className="btn solid" to="/">Find live roles</Link>}</div>}
            </section>
          )}
          {ended.length > 0 && (
            <details className="ended">
              <summary>Not selected<span>{ended.length}</span></summary>
              <ul className="tracklist">{ended.map((e) => <Item key={e.item.id} entry={e} now={now} board={false} onDrag={setDragging} />)}</ul>
            </details>
          )}
          <div className="keeps"><Reminders /><Backup /></div>
        </div>
      )}
      {opened && <Sheet labelledBy="tracked-title" onClose={() => closeLayer('item')}><Details key={opened.item.id} entry={opened} now={now} onStage={look} /></Sheet>}
    </>
  );
}
