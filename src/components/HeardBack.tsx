import { tell, useHeard, type Heard } from '../lib/about';
import { tick } from '../lib/device';
import { ago } from '../lib/format';
import { say } from '../lib/snack';
import { put, track, type Tracked } from '../lib/tracker';

const WAIT = 14 * 86_400_000;

/** The next role worth asking about: quiet for two weeks, or one that already got an answer. */
function nextToAsk(items: Tracked[], heard: Record<string, string>, now: number) {
  return items.filter((t) => {
    if (!t.company || heard[t.id] === 'done' || (t.stage === 'saved')) return false;
    if (t.ended || t.stage !== 'applied') return true;
    return now - Date.parse(t.at) >= WAIT && !(now - Date.parse(heard[t.id] ?? '') < WAIT);
  }).sort((a, b) => b.at.localeCompare(a.at))[0];
}

/** "Did you hear back?", one role at a time. The answers, without names, tell other students who replies. */
export function HeardBack({ items, now }: { items: Tracked[]; now: number }) {
  const heard = useHeard();
  const item = nextToAsk(items, heard, now);
  if (!item) return null;
  const answer = (a: Heard) => {
    tick();
    tell(item.id, a);
    if (a === 'call') track(item, 'interview');
    if (a === 'no') put({ ...item, ended: new Date().toISOString() });
    say(a === 'call' ? 'Well done! Moved to Interview' : a === 'no' ? 'Moved to Not selected. The next one is a tap away.' : 'Thank you. We will ask again in two weeks.');
  };
  const known: Heard | null = item.ended && item.stage === 'applied' ? 'no' : item.stage !== 'applied' ? 'call' : null;
  return (
    <section className="heard" aria-label="Did you hear back?">
      {known ? (
        <>
          <p><b>{known === 'call' ? `${item.company} moved you forward.` : `${item.company} gave you an answer.`}</b> Let other students know this company replies?</p>
          <div className="actions">
            <button type="button" className="btn small solid" onClick={() => { tick(); tell(item.id, known); say('Counted, without your name'); }}>Share without my name</button>
            <button type="button" className="btn small" onClick={() => tell(item.id, null)}>No thanks</button>
          </div>
        </>
      ) : (
        <>
          <p><b>Did you hear back from {item.company}?</b> You applied for {item.title} {ago(item.at, now)}.</p>
          <div className="actions">
            <button type="button" className="btn small solid" onClick={() => answer('call')}>Yes, next round</button>
            <button type="button" className="btn small" onClick={() => answer('no')}>They said no</button>
            <button type="button" className="btn small" onClick={() => answer('none')}>Nothing yet</button>
          </div>
          <p className="hint">Your answer is counted without your name, so others can see who replies.</p>
        </>
      )}
    </section>
  );
}
