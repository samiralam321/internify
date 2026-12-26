import { Copy, Download, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { draw, type Card } from '../lib/card';
import { say } from '../lib/snack';

/** A picture ready to post, with its link. Made before the button is pressed, because phones allow sharing only straight after a tap. */
export function ShareCard({ card, onDone }: { card: Card; onDone: () => void }) {
  const [made, setMade] = useState<{ file: File; src: string } | null>(null);
  const [failed, setFailed] = useState(false);
  // Only what the picture shows: the list behind it is read again every minute.
  const key = JSON.stringify(card);
  useEffect(() => {
    let current = true;
    const what = JSON.parse(key) as Card;
    draw(what).then((blob) => {
      const reader = new FileReader();
      reader.onload = () => { if (current) setMade({ file: new File([blob], what.file, { type: 'image/png' }), src: String(reader.result) }); };
      reader.readAsDataURL(blob);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [key]);

  const canSend = Boolean(made && navigator.canShare?.({ files: [made.file] }));
  const send = async () => {
    try {
      // Many apps drop a separate link when a picture comes along, so the link is in the text.
      if (made && canSend) await navigator.share({ files: [made.file], text: card.text });
      else await navigator.share({ text: card.text });
      onDone();
    } catch { /* the person closed the share sheet */ }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(card.text); say('Text and link copied'); onDone(); } catch { say('Your browser did not let us copy'); }
  };
  return (
    <div className="resumesheet sharesheet">
      <h2 id="share-title">Share this</h2>
      <div className="preview">{made ? <img src={made.src} alt={`Picture: ${card.title}, ${card.name}`} width={1080} height={1350} /> : <p role="status">{failed ? 'The picture could not be made. You can still share the link.' : 'Making the picture…'}</p>}</div>
      <div className="actions">
        {typeof navigator.share === 'function' && <button type="button" className="btn solid" disabled={!made && !failed} onClick={() => void send()}><Share2 size={18} aria-hidden="true" />Share</button>}
        <button type="button" className="btn" onClick={() => void copy()}><Copy size={18} aria-hidden="true" />Copy text and link</button>
        {made && !canSend && <a className="btn" href={made.src} download={card.file}><Download size={18} aria-hidden="true" />Save picture</a>}
      </div>
    </div>
  );
}
