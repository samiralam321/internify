import { useState } from 'react';
import { tileFor } from '../../server/tiles.js';

interface Props {
  name: string;
  slug?: string | null;
  /** Address the server found for this company. */
  logo?: string | null;
  /** A picture that needs space around it, used on the programs page. */
  src?: string;
}

/** The company's real logo. Initials appear only when we could not be sure which company it is. */
export function Mark({ name, slug, logo, src }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  const tile = logo ?? tileFor(slug);
  const url = tile ?? src;
  if (url && broken !== url) return <span className={`mark${tile ? ' tile' : ''}`} aria-hidden="true"><img src={url} alt="" width={44} height={44} loading="lazy" decoding="async" onError={() => setBroken(url)} /></span>;
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  const letters = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  return <span className="mark letters" aria-hidden="true">{letters}</span>;
}
