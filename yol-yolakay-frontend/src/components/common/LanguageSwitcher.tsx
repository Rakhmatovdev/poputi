import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Check, Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { authApi } from '../../api/authApi';

const LANGUAGES = [
  { code: 'uz', flag: 'UZ', name: "O'zbek", nativeName: "O'zbek" },
  { code: 'uz-Cyrl', flag: 'ЎЗ', name: 'Ўзбек', nativeName: 'Кирил' },
  { code: 'ru', flag: 'RU', name: 'Русский', nativeName: 'Русский' },
  { code: 'en', flag: 'EN', name: 'English', nativeName: 'English' },
];

interface LanguageSwitcherProps {
  compact?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ compact = false }) => {
  const { i18n, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const updateUser = useAuthStore((s) => s.updateUser);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const currentLang = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  const handleChange = async (code: string) => {
    i18n.changeLanguage(code);
    setIsOpen(false);
    if (isAuthenticated) {
      try {
        await authApi.updateProfile({ preferredLanguage: code });
        updateUser({ preferredLanguage: code });
      } catch {
        // Language is already changed locally; server sync can fail silently.
      }
    }
  };

  if (!compact) {
    return (
      <div className="flex flex-col gap-2">
        {LANGUAGES.map((lang) => (
          <motion.button
            key={lang.code}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleChange(lang.code)}
            className={`flex items-center gap-3 p-4 rounded-2xl border transition-all duration-200 ${
              i18n.language === lang.code
                ? 'bg-[#FFB020]/10 border-[#FFB020]/30 text-[#FFB020]'
                : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-primary)] hover:border-[#FFB020]/20'
            }`}
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-xs font-black">{lang.flag}</span>
            <div className="text-left">
              <p className="font-medium text-sm">{lang.name}</p>
              <p className="text-xs text-[var(--text-secondary)]">{lang.nativeName}</p>
            </div>
            {i18n.language === lang.code && (
              <Check size={18} className="ml-auto" />
            )}
          </motion.button>
        ))}
      </div>
    );
  }

  return (
    <div className="language-switcher-creative relative" onKeyDown={(event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        event.currentTarget.querySelector('button')?.focus();
      }
    }}>
      <motion.button
        whileTap={{ scale: 0.96 }}
        onClick={() => setIsOpen(!isOpen)}
        className="language-trigger"
        aria-label={t('settings.language')}
        aria-expanded={isOpen}
        type="button"
      >
        <span className="language-trigger-icon"><Languages size={14} /></span>
        <span className="language-trigger-code">{currentLang.flag}</span>
        <span className="language-trigger-name">{currentLang.name}</span>
        <ChevronDown
          size={14}
          className={`language-trigger-chevron ${isOpen ? 'rotate-180' : ''}`}
        />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              className="language-menu"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => handleChange(lang.code)}
                  className={`language-option ${i18n.language === lang.code ? 'is-active' : ''}`}
                  type="button"
                >
                  <span className="language-option-code">{lang.flag}</span>
                  <span className="language-option-text">
                    <strong>{lang.name}</strong>
                    <small>{lang.nativeName}</small>
                  </span>
                  {i18n.language === lang.code && (
                    <Check size={15} className="language-option-check" />
                  )}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LanguageSwitcher;
