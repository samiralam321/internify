import { COMPANY_META_BY_NAME } from '../data/companyLogos';

const LOGO_BY_SLUG = new Map(Object.values(COMPANY_META_BY_NAME).map((m) => [m.slug, m.heroIconPath ?? m.logoPath]));

/** The company's logo when we have it, otherwise its initials. */
export function Mark({ name, slug, src }: { name: string; slug?: string | null; src?: string }) {
  const logo = src ?? (slug ? LOGO_BY_SLUG.get(slug) : undefined);
  if (logo) return <span className="mark" aria-hidden="true"><img src={logo} alt="" loading="lazy" /></span>;
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/);
  const letters = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '?').slice(0, 2)).toUpperCase();
  return <span className="mark letters" aria-hidden="true">{letters}</span>;
}
