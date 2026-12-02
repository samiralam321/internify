import React from 'react';
import { getCompanyGroupMeta } from '../data/companyLogos';

interface CompanyMarkProps {
  name: string;
  short: string;
  brandColor: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  useHeroIcon?: boolean;
}

export const CompanyMark: React.FC<CompanyMarkProps> = ({
  name,
  short,
  brandColor,
  size = 'md',
  useHeroIcon = false,
}) => {
  const meta = getCompanyGroupMeta(name);
  const src = useHeroIcon && meta.heroIconPath ? meta.heroIconPath : meta.logoPath;

  if (size === 'xl') {
    return (
      <div className="flex h-20 w-full items-center justify-center">
        <div className="inline-flex h-16 items-center justify-center rounded-xl px-5 py-2.5 dark:bg-[#f1f5f9]/95 dark:ring-1 dark:ring-white/15">
          <img
            src={src}
            alt={`${meta.displayName} logo`}
            loading="lazy"
            className="max-h-12 w-auto max-w-[165px] object-contain sm:max-h-14"
          />
        </div>
      </div>
    );
  }

  const boxClasses = {
    sm: 'h-9 w-9 rounded-lg p-1.5',
    md: 'h-11 w-14 rounded-lg px-2 py-1.5',
    lg: 'h-12 w-16 rounded-xl px-2.5 py-2',
  }[size];

  if (!src) {
    return (
      <div
        className={`inline-flex shrink-0 items-center justify-center border border-slate-200/80 font-display text-xs font-bold select-none dark:border-white/15 ${boxClasses}`}
        style={{ backgroundColor: `${brandColor}12`, color: brandColor }}
        aria-hidden="true"
        title={name}
      >
        {short}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center border border-slate-200/90 bg-white dark:border-white/15 dark:bg-[#f5f6f8] ${boxClasses}`}
      title={name}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="max-h-full max-w-full object-contain"
      />
    </div>
  );
};
