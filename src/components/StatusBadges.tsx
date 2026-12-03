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

export const StatusBadge: React.FC<{
  status: ApplicationStatus;
  tone?: 'auto' | 'dark';
}> = ({ status, tone = 'auto' }) => {
  const config: Record<
    ApplicationStatus,
    {
      label: string;
      autoClasses: string;
      darkClasses: string;
      Icon: React.ComponentType<{ className?: string }>;
    }
  > = {
    Open: {
      label: 'Open',
      autoClasses:
        'bg-[#ecfdf3] text-[#166534] border-[#bbf7d0] dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
      darkClasses:
        'bg-emerald-500/20 text-emerald-200 border-emerald-400/35 backdrop-blur-xs',
      Icon: CheckCircle2,
    },
    Upcoming: {
      label: 'Upcoming',
      autoClasses:
        'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
      darkClasses:
        'bg-sky-500/20 text-sky-200 border-sky-400/35 backdrop-blur-xs',
      Icon: Clock,
    },
    Closed: {
      label: 'Closed',
      autoClasses:
        'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
      darkClasses:
        'bg-white/10 text-slate-200 border-white/20 backdrop-blur-xs',
      Icon: Lock,
    },
    'Not announced': {
      label: 'Next edition not announced',
      autoClasses:
        'bg-slate-50 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/15',
      darkClasses:
        'bg-white/[0.12] text-white/90 border-white/20 backdrop-blur-xs',
      Icon: AlertCircle,
    },
    'Needs verification': {
      label: 'Needs verification',
      autoClasses:
        'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
      darkClasses:
        'bg-amber-500/20 text-amber-200 border-amber-400/35 backdrop-blur-xs',
      Icon: HelpCircle,
    },
  };

  const { label, autoClasses, darkClasses, Icon } = config[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        tone === 'dark' ? darkClasses : autoClasses
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

export const PathwayBadge: React.FC<{
  pathway: PathwayIndicator;
  tone?: 'auto' | 'dark';
}> = ({ pathway, tone = 'auto' }) => {
  const config: Record<
    PathwayIndicator,
    {
      autoClasses: string;
      darkClasses: string;
      Icon: React.ComponentType<{ className?: string }>;
    }
  > = {
    'Direct internship': {
      autoClasses:
        'bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0] dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
      darkClasses:
        'bg-emerald-500/22 text-emerald-200 border-emerald-400/35 backdrop-blur-xs',
      Icon: Briefcase,
    },
    'Internship pathway': {
      autoClasses:
        'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/70',
      darkClasses:
        'bg-indigo-500/25 text-indigo-200 border-indigo-400/35 backdrop-blur-xs',
      Icon: Compass,
    },
    'Interview opportunity': {
      autoClasses:
        'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/70',
      darkClasses:
        'bg-violet-500/25 text-violet-200 border-violet-400/35 backdrop-blur-xs',
      Icon: MessageSquare,
    },
    'Experience only': {
      autoClasses:
        'bg-slate-50 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/15',
      darkClasses:
        'bg-white/[0.12] text-white/90 border-white/20 backdrop-blur-xs',
      Icon: Sparkles,
    },
    'Not confirmed': {
      autoClasses:
        'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
      darkClasses:
        'bg-amber-500/20 text-amber-200 border-amber-400/35 backdrop-blur-xs',
      Icon: HelpCircle,
    },
  };

  const { autoClasses, darkClasses, Icon } = config[pathway];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        tone === 'dark' ? darkClasses : autoClasses
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{pathway}</span>
    </span>
  );
};
