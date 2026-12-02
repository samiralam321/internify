import React from 'react';

const MARQUEE_LOGOS = [
  { name: 'Amazon', logo: '/logos/amazon.svg' },
  { name: 'Google', logo: '/logos/google.svg' },
  { name: 'Microsoft', logo: '/logos/microsoft-alt.svg' },
  { name: 'Salesforce', logo: '/logos/salesforce.svg' },
  { name: 'Uber', logo: '/logos/uber-alt.svg' },
  { name: 'Adobe', logo: '/logos/adobe.svg' },
  { name: 'Flipkart', logo: '/logos/flipkart.svg' },
  { name: 'Atlassian', logo: '/logos/atlassian.svg' },
  { name: 'NVIDIA', logo: '/logos/nvidia.svg' },
  { name: 'Oracle', logo: '/logos/oracle.svg' },
  { name: 'GitHub', logo: '/logos/github.svg' },
  { name: 'Goldman Sachs', logo: '/logos/goldman-sachs.svg' },
];

export const CompanyMarqueeStrip: React.FC = () => {
  return (
    <section
      aria-label="Featured verified organizations"
      className="border-b border-black/[0.06] bg-white py-5 dark:border-white/[0.08] dark:bg-[#0b0d10]"
    >
      <div className="mx-auto max-w-6xl px-4 text-center sm:px-6">
        <p className="text-xs font-medium text-[#5a6577] dark:text-[#a1a9b8]">
          Direct career portals &amp; campus programs from 28+ verified organizations
        </p>
      </div>

      <div className="marquee-mask relative mt-3 overflow-hidden">
        <div className="marquee-track flex w-max items-center gap-8 px-4 sm:gap-10">
          {[...MARQUEE_LOGOS, ...MARQUEE_LOGOS].map((item, idx) => (
            <div
              key={`${item.name}-${idx}`}
              className="flex h-9 shrink-0 items-center justify-center rounded-lg px-2 py-1 opacity-75 grayscale transition-all duration-200 hover:opacity-100 hover:grayscale-0 dark:rounded-full dark:border dark:border-white/15 dark:bg-[#f1f5f9]/92 dark:px-3.5 dark:opacity-95 dark:grayscale-0"
              aria-hidden={idx >= MARQUEE_LOGOS.length}
            >
              <img
                src={item.logo}
                alt={idx < MARQUEE_LOGOS.length ? item.name : ''}
                className="max-h-6 w-auto max-w-[100px] object-contain"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
