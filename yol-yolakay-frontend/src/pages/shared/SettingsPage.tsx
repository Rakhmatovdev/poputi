import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Palette, Info } from 'lucide-react';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import ThemeSwitcher from '../../components/common/ThemeSwitcher';

const SettingsPage: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">
        {t('settings.title')}
      </h2>

      {/* Language Section */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4 glass">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Globe size={18} className="text-[var(--accent)]" />
          <span>{t('settings.language')}</span>
        </h3>
        <div className="flex justify-between items-center bg-[var(--surface-2)] p-3 rounded-xl">
          <span className="text-xs text-[var(--text-secondary)]">Ilova tili</span>
          <LanguageSwitcher />
        </div>
      </div>

      {/* Theme Section */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4 glass">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <Palette size={18} className="text-[var(--accent)]" />
          <span>{t('settings.theme')}</span>
        </h3>
        <div className="flex justify-between items-center bg-[var(--surface-2)] p-3 rounded-xl">
          <span className="text-xs text-[var(--text-secondary)]">Rang mavzusi</span>
          <ThemeSwitcher />
        </div>
      </div>

      {/* Info Section */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm space-y-3 glass text-center">
        <Info size={24} className="mx-auto text-[var(--text-secondary)]" />
        <h4 className="font-bold text-xs">Yo'l-Yo'lakay</h4>
        <p className="text-[10px] text-[var(--text-secondary)]">Versiya 1.0.0 (2026)</p>
      </div>
    </div>
  );
};

export default SettingsPage;
