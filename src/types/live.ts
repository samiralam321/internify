export type RoleKind = 'internship' | 'fulltime' | 'contract' | 'challenge';

export interface LiveRole {
  id: string;
  title: string;
  company: string | null;
  companySlug: string | null;
  kind: RoleKind;
  batches: number[];
  openToAll: boolean;
  eligibility: string | null;
  pay: string | null;
  payMonthly: number | null;
  rewards: string | null;
  location: string | null;
  remote: boolean;
  duration: string | null;
  deadline: string | null;
  closingSoon: boolean;
  applyUrl: string;
  applyHost: string;
  official: boolean;
  /** Address of the company's logo on this site; null when we could not be sure which company it is. */
  logo?: string | null;
  postedAt: string;
  firstPostedAt: string;
}

/** What is known about one role beyond its post. */
export interface About {
  /** When its own page was last seen open. */
  openAt: string | null;
  /** The job page asks applicants for money. */
  fee: boolean;
  /** How many students reported it; 0 until enough of them agree. */
  closed: number;
  fake: number;
  plan: { topics: { topic: string; cover: string }[]; questions: { ask: string; tip: string }[] } | null;
  /** What students heard from this company; null until enough of them told us. */
  replies: { told: number; calls: number; no: number } | null;
}

export interface FlaggedRole { id: string; title: string; company: string | null; hidden: boolean; closed: number; fake: number }

export interface Feed {
  fetchedAt: string;
  sources: { ok: boolean; latestPostAt: string | null; roles: number }[];
  jobs: LiveRole[];
}

export interface Referrer {
  id: string;
  name: string;
  title: string;
  company: string;
  companySlug: string;
  domain: string;
  helpsWith: string;
  verifiedAt: string;
  slotsLeft: number;
  referredCount: number;
  logo?: string | null;
}

export type RequestStatus = 'sent' | 'accepted' | 'referred' | 'declined' | 'withdrawn' | 'expired';

export interface StudentProfile {
  name: string;
  batch: number;
  college: string;
  resumeUrl: string;
  profileUrl: string | null;
}

export interface SentRequest {
  id: string;
  jobTitle: string;
  jobUrl: string;
  status: RequestStatus;
  reply: string | null;
  createdAt: string;
  expiresAt: string;
  referrerId: string;
  referrerName: string;
  referrerTitle: string;
  company: string;
  companySlug: string;
  reported: boolean;
}

export interface InboxRequest {
  id: string;
  jobTitle: string;
  jobUrl: string;
  /** null once the request is over without a referral. */
  note: string | null;
  student: Omit<StudentProfile, 'resumeUrl'> & { resumeUrl: string | null };
  studentEmail: string | null;
  status: RequestStatus;
  reply: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface MyReferrer {
  name: string;
  title: string;
  company: string;
  companySlug: string;
  domain: string;
  helpsWith: string;
  weeklySlots: number;
  accepting: boolean;
  review: 'approved' | 'pending' | 'blocked';
  verifiedAt: string;
  usedThisWeek: number;
  fresh: boolean;
}

export interface Me {
  email: string;
  admin: boolean;
  work: { kind: 'known' | 'unknown' | 'personal' | 'campus'; domain: string; slug?: string; name?: string };
  student: StudentProfile | null;
  referrer: MyReferrer | null;
  sent: SentRequest[];
  inbox: InboxRequest[];
  watches: { companySlug: string; company: string }[];
  /** Whether this account holds a copy of a tracker. */
  backup?: boolean;
}

export interface ReviewItem {
  id: string;
  name: string;
  title: string;
  company: string;
  domain: string;
  email: string;
  review: 'approved' | 'pending' | 'blocked';
  verifiedAt: string;
  reports: string[];
}
