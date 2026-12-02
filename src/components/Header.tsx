import React, { useState } from 'react';
import { Bookmark, Menu, X } from 'lucide-react';
import { ThemeToggleButton } from './ThemeToggleButton';

interface HeaderProps {
  savedCount: number;
  onJumpToSaved: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  savedCount,
  onJumpToSaved,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Opportunities', href: '#opportunities' },
    { label: 'Categories', href: '#categories' },
    { label: 'How it works', href: '#how-it-works' },
    { label: 'About', href: '#about' },
  ];

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/75 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0e1116]/85">
      <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Crisp Wordmark inspired by Mindly° */}
        <a
          href="#top"
          className="flex min-w-0 items-center gap-2 rounded-lg text-[#111315] no-underline dark:text-[#f3f4f6]"
        >
          <span className="truncate font-display text-[17px] font-bold tracking-tight whitespace-nowrap text-[#111315] sm:text-xl dark:text-[#f3f4f6]">
            Internify<span className="text-[#167c42] dark:text-[#61cf84]">°</span>
          </span>
        </a>

        {/* Center: Floating Pill Nav matching reference */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-black/[0.08] bg-white/85 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:flex dark:border-white/[0.1] dark:bg-[#161a22]/90"
        >
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-4 py-1.5 text-sm font-medium text-[#4b5563] transition-colors hover:bg-[#f3f3f0] hover:text-[#111315] dark:text-[#a1a9b8] dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Theme Toggle + Saved pill */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggleButton />

          <button
            type="button"
            onClick={onJumpToSaved}
            aria-label={`Saved opportunities (${savedCount})`}
            className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-3.5 text-sm font-medium text-[#111315] transition-colors hover:bg-[#f3f3f0] dark:border-white/15 dark:bg-[#161a22] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
          >
            <Bookmark
              className={`h-4 w-4 ${savedCount > 0 ? 'fill-[#167c42] text-[#167c42] dark:fill-[#61cf84] dark:text-[#61cf84]' : 'text-slate-600 dark:text-[#a1a9b8]'}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Saved</span>
            <span
              className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums ${
                savedCount > 0
                  ? 'bg-[#ecfdf3] text-[#166534] dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-[#f1f1ee] text-[#4b5563] dark:bg-white/10 dark:text-[#a1a9b8]'
              }`}
            >
              {savedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#111315] transition-colors hover:bg-[#f3f3f0] lg:hidden dark:border-white/15 dark:bg-[#161a22] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="border-t border-black/[0.06] bg-white px-4 py-3 lg:hidden dark:border-white/[0.08] dark:bg-[#11151b]"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={closeMenu}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#374151] hover:bg-[#f7f7f5] hover:text-[#111315] dark:text-[#d1d5db] dark:hover:bg-white/[0.06] dark:hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
};
