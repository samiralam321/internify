import type { LiveRole } from '../types/live';
import { short } from './format';

export const KIND = { internship: 'Internship', fulltime: 'Full-time', contract: 'Hourly contract', challenge: 'Challenge' } as const;

export function batchText(role: LiveRole) {
  if (role.openToAll) return 'Any batch';
  if (!role.batches.length) return 'Batch not stated';
  const [a, z] = [role.batches[0], role.batches.at(-1) as number];
  if (role.batches.length > 2 && z - a === role.batches.length - 1) return `${short(a)} to ${short(z)}`;
  return role.batches.map(short).join(', ');
}

export const payText = (role: LiveRole) => role.pay ?? (role.kind === 'challenge' ? 'Prizes' : 'Pay not stated');
export const asItem = (role: LiveRole) => ({ id: role.id, title: role.title, company: role.company ?? '', url: role.applyUrl, slug: role.companySlug, logo: role.logo, deadline: role.deadline });
