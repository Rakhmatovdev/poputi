import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, Monitor, ChevronDown, Check } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

type Theme = 'light' | 'dark' | 'system';

const options: { value: Theme; icon: React.ReactNode; label: string; short: string }[] = [
  { value: 'light', icon: <Sun size={15} />, label: 'Light', short: 'Light' },
  { value: 'system', icon: <Monitor size={15} />, label: 'System', short: 'Auto' },
  { value: 'dark', icon: <Moon size={15} />, label: 'Dark', short: 'Dark' },
];

export const ThemeSwitcher: React.FC<{ compact?: boolean }> = ({ compact = true }) => {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const current = options.find((option) => option.value === theme) || options[1];

  if (!compact) {
    return (
      <div className="theme-menu-list">
        {options.map((option) => (
          <button key={option.value} onClick={() => setTheme(option.value)} type="button">
            {option.icon}
            <span>{option.label}</span>
            {theme === option.value && <Check size={15} />}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="theme-switcher-creative relative">
      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => setIsOpen((value) => !value)}
        className="theme-trigger"
        aria-label="Rang rejimini tanlash"
        type="button"
      >
        <span className="theme-trigger-icon">{current.icon}</span>
        <span className="theme-trigger-name">{current.short}</span>
        <ChevronDown size={13} className={isOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              className="theme-menu"
            >
              {options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setTheme(option.value);
                    setIsOpen(false);
                  }}
                  className={theme === option.value ? 'is-active' : ''}
                >
                  <span>{option.icon}</span>
                  <strong>{option.label}</strong>
                  {theme === option.value && <Check size={15} />}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ThemeSwitcher;
