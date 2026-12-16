import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Palette, Info, Volume2, VolumeX, Smartphone, Home, Briefcase, Save } from 'lucide-react';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import ThemeSwitcher from '../../components/common/ThemeSwitcher';
import Button from '../../components/common/Button';
import { useToast } from '../../components/common/useToast';
import { triggerHaptic } from '../../hooks/useHaptic';
import useSoundNotification from '../../hooks/useSoundNotification';

const SettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { playNewOfferSound } = useSoundNotification();

  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem('pref_sound_enabled') !== 'false'
  );
  const [hapticEnabled, setHapticEnabled] = useState(
    () => localStorage.getItem('pref_haptic_enabled') !== 'false'
  );
  const [homeAddress, setHomeAddress] = useState(
    () => localStorage.getItem('pref_home_address') || ''
  );
  const [workAddress, setWorkAddress] = useState(
    () => localStorage.getItem('pref_work_address') || ''
  );

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    localStorage.setItem('pref_sound_enabled', String(next));
    if (next) playNewOfferSound();
    showToast(next ? 'Ovozli bildirishnomalar yoqildi' : "Ovozli bildirishnomalar o'chirildi", 'info');
  };

  const toggleHaptic = () => {
    const next = !hapticEnabled;
    setHapticEnabled(next);
    localStorage.setItem('pref_haptic_enabled', String(next));
    if (next) triggerHaptic(20);
    showToast(next ? 'Vibratsiya yoqildi' : "Vibratsiya o'chirildi", 'info');
  };

  const handleSavePlaces = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('pref_home_address', homeAddress.trim());
    localStorage.setItem('pref_work_address', workAddress.trim());
    triggerHaptic(15);
    showToast('Sevimli manzillar saqlandi', 'success');
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-5">
      <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">
        {t('settings.title')}
      </h2>

      {/* Language & Theme */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3">
        <div className="flex justify-between items-center bg-[var(--surface-2)] p-3 rounded-xl">
          <span className="text-xs font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <Globe size={16} className="text-[var(--accent)]" />
            {t('settings.language')}
          </span>
          <LanguageSwitcher />
        </div>

        <div className="flex justify-between items-center bg-[var(--surface-2)] p-3 rounded-xl">
          <span className="text-xs font-semibold flex items-center gap-2 text-[var(--text-primary)]">
            <Palette size={16} className="text-[var(--accent)]" />
            {t('settings.theme')}
          </span>
          <ThemeSwitcher />
        </div>
      </div>

      {/* Sound & Haptic Preferences */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3">
        <h3 className="font-bold text-sm text-[var(--text-primary)]">Bildirishnoma va sezgirlik</h3>

        <button
          type="button"
          onClick={toggleSound}
          className="w-full flex items-center justify-between p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]"
        >
          <span className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
            {soundEnabled ? <Volume2 size={16} className="text-[var(--accent)]" /> : <VolumeX size={16} className="text-[var(--text-secondary)]" />}
            Ovozli signallar
          </span>
          <span className={soundEnabled ? 'trip-toggle is-on' : 'trip-toggle'} />
        </button>

        <button
          type="button"
          onClick={toggleHaptic}
          className="w-full flex items-center justify-between p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]"
        >
          <span className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
            <Smartphone size={16} className={hapticEnabled ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'} />
            Taktil vibratsiya (Haptics)
          </span>
          <span className={hapticEnabled ? 'trip-toggle is-on' : 'trip-toggle'} />
        </button>
      </div>

      {/* Saved Favorite Places */}
      <form
        onSubmit={handleSavePlaces}
        className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3"
      >
        <h3 className="font-bold text-sm text-[var(--text-primary)]">Saqlangan manzillar</h3>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
            <Home size={13} className="text-[var(--accent)]" /> Uy manzili
          </span>
          <input
            type="text"
            value={homeAddress}
            onChange={(e) => setHomeAddress(e.target.value)}
            placeholder="Masalan: Toshkent, Chilonzor 9-kvartal"
            className="input-base !text-xs !py-2.5"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
            <Briefcase size={13} className="text-[var(--accent)]" /> Ish manzili
          </span>
          <input
            type="text"
            value={workAddress}
            onChange={(e) => setWorkAddress(e.target.value)}
            placeholder="Masalan: Toshkent, Amir Temur shoh ko'chasi"
            className="input-base !text-xs !py-2.5"
          />
        </label>

        <Button type="submit" variant="primary" size="sm" fullWidth leftIcon={<Save size={14} />}>
          Manzillarni saqlash
        </Button>
      </form>

      {/* Info Section */}
      <div className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-1.5 text-center">
        <Info size={20} className="mx-auto text-[var(--text-secondary)]" />
        <h4 className="font-bold text-xs">Yo&apos;l-Yo&apos;lakay</h4>
        <p className="text-[10px] text-[var(--text-secondary)]">Versiya 2.0.0 (2026)</p>
      </div>
    </div>
  );
};

export default SettingsPage;
