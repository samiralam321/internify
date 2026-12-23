import { Moon, Sun } from 'lucide-react';
import { ThemeAnimationType, useModeAnimation } from 'react-theme-switch-animation';

export function ThemeToggleButton() {
  const { ref, toggleSwitchTheme, isDarkMode } = useModeAnimation({
    animationType: ThemeAnimationType.CIRCLE,
    duration: 600,
    easing: 'ease-in-out',
    globalClassName: 'dark',
  });
  return (
    <button ref={ref} type="button" className="onband square" onClick={toggleSwitchTheme} aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
      {isDarkMode ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
