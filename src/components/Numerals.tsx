import type { Batch } from '../lib/batch';

/** Varsity numerals: an outline, a felt layer and the face, stitched along the edge. */
export function Numerals({ batch }: { batch: Batch }) {
  const text = batch === 'all' ? 'ALL' : String(batch).slice(-2);
  const size = batch === 'all' ? 230 : 380;
  const at = { x: 280, y: batch === 'all' ? 270 : 320, fontSize: size };
  return (
    <svg key={text} className="numerals" viewBox="0 0 560 350" aria-hidden="true">
      <text className="edge" {...at}>{text}</text>
      <text className="felt" {...at}>{text}</text>
      <text className="thread" {...at} style={{ strokeWidth: 13, strokeDasharray: '1.6 9' }}>{text}</text>
      <text className="face" {...at}>{text}</text>
    </svg>
  );
}
