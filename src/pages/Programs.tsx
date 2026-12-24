import { ArrowUpRight, Bookmark, ChevronDown, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Mark } from '../components/Mark';
import { getCompanyGroupMeta, groupOpportunitiesByCompany } from '../data/companyLogos';
import { OPPORTUNITIES } from '../data/opportunities';
import { RESOURCE_ITEMS } from '../data/resources';
import { shortDate } from '../lib/format';
import { leftToApply } from '../lib/applied';
import { setQuery, useRoute } from '../lib/router';
import { asTracked, importOldSaves, programUrl, track, untrack, useTracker } from '../lib/tracker';
import { APPLICATION_STATUSES, BENEFIT_TAGS, ELIGIBILITY_OPTIONS, OPPORTUNITY_CATEGORIES, type Opportunity } from '../types/opportunity';
import { INITIAL_FILTER_STATE, filterOpportunities } from '../utils/filterOpportunities';

const STATUS: Record<Opportunity['status'], string> = { Open: 'Open', Upcoming: 'Upcoming', Closed: 'Closed', 'Not announced': 'Dates not announced', 'Needs verification': 'Check dates on site' };

function pick<T extends string>(options: readonly T[], value: string | null): T[] {
  return options.filter((o) => o === value);
}

function Program({ p, open, onToggle }: { p: Opportunity; open: boolean; onToggle: () => void }) {
  const saved = useTracker()[p.id];
  const facts = [['Who can apply', p.whoCanApply], ['Deadline', p.deadlineLabel], ['Location', p.location], ['Duration', p.duration], ['Skills that help', p.skills.join(', ')], ['Source', `${p.officialSource}, checked ${shortDate(p.lastVerifiedDate)}`]].filter((f): f is [string, string] => Boolean(f[1]));
  return (
    <div className={`prog${open ? ' open' : ''}`} id={`program-${p.id}`}>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span><b>{p.programName}</b><br /><span className="muted">{p.opportunityType}. {p.pathway === 'Not confirmed' ? 'Internship outcome not confirmed' : p.pathway}</span></span>
        <span className={`state${p.status === 'Open' ? ' accepted' : ' expired'}`}>{STATUS[p.status]}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      {open && (
        <div className="detail">
          <p className="prose">{p.shortDescription}</p>
          <ul className="prose">{p.whatItOffers.map((o) => <li key={o}>{o}</li>)}</ul>
          <p className="prose">{p.pathwayExplanation}</p>
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {p.verificationNote && <p className="muted prose">{p.verificationNote}</p>}
          <div className="actions">
            <a className="btn solid" href={programUrl(p)} target="_blank" rel="noopener noreferrer" onClick={() => leftToApply(asTracked(p))}>{p.isDirectApplicationConfirmed ? 'Apply on official site' : 'Open official site'}<ArrowUpRight size={16} aria-hidden="true" /></a>
            <button type="button" className="btn" aria-pressed={Boolean(saved)} onClick={() => (saved ? untrack(p.id) : track(asTracked(p), 'saved'))}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />{saved ? 'In tracker' : 'Save'}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Programs() {
  const { query } = useRoute();
  const q = query.get('q') ?? '';
  const company = query.get('company');
  const linked = query.get('open');
  const [open, setOpen] = useState<string | null>(linked);
  // This page stays ready in the background, so a later link has to open its program too.
  const [followed, setFollowed] = useState(linked);
  if (linked !== followed) { setFollowed(linked); if (linked) setOpen(linked); }

  useEffect(() => {
    importOldSaves(OPPORTUNITIES);
    const target = linked ? `program-${linked}` : window.location.hash === '#portals' ? 'portals' : null;
    if (target) document.getElementById(target)?.scrollIntoView();
  }, [linked]);

  const category = query.get('category');
  const status = query.get('status');
  const who = query.get('who');
  const benefit = query.get('benefit');
  const shown = useMemo(() => {
    const list = filterOpportunities(OPPORTUNITIES, {
      ...INITIAL_FILTER_STATE, search: q,
      categories: pick(OPPORTUNITY_CATEGORIES, category), statuses: pick(APPLICATION_STATUSES, status),
      eligibilities: pick(ELIGIBILITY_OPTIONS, who), benefits: pick(BENEFIT_TAGS, benefit),
    }, []);
    return groupOpportunitiesByCompany(company ? list.filter((p) => getCompanyGroupMeta(p.company).slug === company) : list);
  }, [q, category, status, who, benefit, company]);
  const count = shown.reduce((n, g) => n + g.opportunities.length, 0);

  const select = (id: string, label: string, value: string | null, options: readonly string[]) => (
    <span><label className="sr" htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value ?? ''} onChange={(e) => setQuery({ [id]: e.target.value })}>
        <option value="">{label}</option>{options.map((o) => <option key={o}>{o}</option>)}
      </select></span>
  );

  return (
    <>
      <section className="band"><div className="wrap pagehead">
        <h1>Programs that come back every year</h1>
        <p>{OPPORTUNITIES.length} internships, hackathons and fellowships worth planning for, with what each one really leads to and the official link.</p>
      </div></section>
      <div className="tools"><div className="wrap">
        <div className="search"><Search size={18} aria-hidden="true" /><label className="sr" htmlFor="pq">Search programs</label>
          <input id="pq" className="input" type="search" value={q} placeholder="Program, company or skill" onChange={(e) => setQuery({ q: e.target.value, open: null })} /></div>
        <div className="chips">
          {select('category', 'Any type', category, OPPORTUNITY_CATEGORIES)}
          {select('status', 'Any status', status, APPLICATION_STATUSES)}
          {select('who', 'Anyone', who, ELIGIBILITY_OPTIONS)}
          {select('benefit', 'Any benefit', benefit, BENEFIT_TAGS)}
        </div>
      </div></div>
      <div className="wrap page">
        <p className="muted" role="status" style={{ paddingBottom: '1rem' }}>{count} of {OPPORTUNITIES.length} programs{company && <>, one company only. <button type="button" className="textlink" onClick={() => setQuery({ company: null })}>Show all companies</button></>}</p>
        {shown.map((g) => (
          <section key={g.meta.slug} className="group">
            <header><Mark name={g.meta.displayName} slug={g.meta.slug} src={g.meta.heroIconPath ?? g.meta.logoPath} /><h2>{g.meta.displayName}</h2></header>
            <div>{g.opportunities.map((p) => <Program key={p.id} p={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} />)}</div>
          </section>
        ))}
        {!count && <div className="empty"><h2>No program matches</h2><p>Try a company name, or clear the filters.</p><button type="button" className="btn solid" onClick={() => setQuery({ q: null, category: null, status: null, who: null, benefit: null, company: null })}>Clear filters</button></div>}
        <section className="section" id="portals">
          <h2>Official career portals</h2>
          <div className="portals">
            {RESOURCE_ITEMS.map((r) => (
              <a key={r.id} href={r.url} target="_blank" rel="noopener noreferrer"><Mark name={r.title} src={r.logoPath} /><span><b>{r.title}</b><span className="muted">{r.tag}</span></span></a>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
