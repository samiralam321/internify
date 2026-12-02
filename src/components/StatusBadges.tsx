import React from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  HelpCircle,
  Lock,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { ApplicationStatus, PathwayIndicator } from '../types/opportunity';

export const StatusBadge: React.FC<{ status: ApplicationStatus }> = ({ status }) => {
  const config: Record<
    ApplicationStatus,
    { label: string; classes: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    Open: {
      label: 'Open',
      classes:
        'bg-[#ecfdf3] text-[#166534] border-[#bbf7d0] dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
      Icon: CheckCircle2,
    },
    Upcoming: {
      label: 'Upcoming',
      classes:
        'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
      Icon: Clock,
    },
    Closed: {
      label: 'Closed',
      classes:
        'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
      Icon: Lock,
    },
    'Not announced': {
      label: 'Next edition not announced',
      classes:
        'bg-slate-50 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/15',
      Icon: AlertCircle,
    },
    'Needs verification': {
      label: 'Needs verification',
      classes:
        'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
      Icon: HelpCircle,
    },
  };

  const { label, classes, Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const PathwayBadge: React.FC<{ pathway: PathwayIndicator }> = ({ pathway }) => {
  const config: Record<
    PathwayIndicator,
    { classes: string; Icon: React.ComponentType<{ className?: string }> }
  > = {
    'Direct internship': {
      classes:
        'bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
      Icon: Briefcase,
    },
    'Internship pathway': {
      classes:
        'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/70',
      Icon: Compass,
    },
    'Interview opportunity': {
      classes:
        'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
      Icon: MessageSquare,
    },
    'Experience only': {
      classes:
        'bg-slate-50 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/15',
      Icon: Sparkles,
    },
    'Not confirmed': {
      classes:
        'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
      Icon: HelpCircle,
    },
  };

  const { classes, Icon } = config[pathway];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{pathway}</span>
    </span>
  );
};
