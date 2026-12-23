import type { Fit } from '../../shared/fit.js';

const ZONES = [['stretch', 'Stretch'], ['possible', 'Possible'], ['strong', 'Strong']] as const;

/** Which of the six bars a result reaches: its verdict picks the pair, and the share of skills shown picks the bar in it. */
function levelOf({ verdict, matches, gaps, warnings }: Fit) {
  const zone = ZONES.findIndex(([name]) => name === verdict);
  if (zone < 0) return 0;
  const share = matches.length / Math.max(1, matches.length + gaps.length);
  const upper = share >= [0.35, 0.5, 0.75][zone] && !(zone === 0 && warnings.length);
  return zone * 2 + (upper ? 2 : 1);
}

/** Six rising bars in three named zones, with an arrow at the student's own place. */
export function FitBars({ fit }: { fit: Fit }) {
  const level = levelOf(fit);
  if (!level) return null;
  return (
    <div className="fitbars" role="img" aria-label={`Your place: bar ${level} of 6, in the ${fit.verdict} zone. The zones are stretch, possible and strong.`}>
      {ZONES.map(([name, label], z) => (
        <div key={name} className={name === fit.verdict ? `${name} here` : name}>
          <div>{[z * 2 + 1, z * 2 + 2].map((n) => <i key={n} className={n === level ? 'on you' : n < level ? 'on' : ''} style={{ height: `${10 + n * 7}px` }} />)}</div>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
