import React, { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  ThemeAnimationType,
  useModeAnimation,
} from 'react-theme-switch-animation';

export const ThemeToggleButton: React.FC = () => {
  const { ref, toggleSwitchTheme, isDarkMode } = useModeAnimation({
    animationType: ThemeAnimationType.CIRCLE,
    duration: 750,
    easing: 'ease-in-out',
    globalClassName: 'dark',
  });

  useEffect(() => {
    const color = isDarkMode ? '#0b0d10' : '#ffffff';
    document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach((meta) => meta.setAttribute('content', color));
  }, [isDarkMode]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={toggleSwitchTheme}
      aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDarkMode}
      title={isDarkMode ? 'Light mode' : 'Dark mode'}
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/[0.1] bg-white text-[#111315] transition-colors hover:bg-[#f3f3f0] dark:border-white/15 dark:bg-[#161a22] dark:text-[#f3f4f6] dark:hover:bg-[#1f2530]"
    >
      {isDarkMode ? (
        <Sun className="h-4 w-4 text-[#fbbf24]" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
};
