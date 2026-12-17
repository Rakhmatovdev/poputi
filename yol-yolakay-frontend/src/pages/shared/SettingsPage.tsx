import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Globe, Palette, Info, Volume2, VolumeX, Smartphone, Home, Briefcase, Save,
  ShieldCheck, UserPlus, Trash2, ShieldBan,
} from 'lucide-react';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';
import ThemeSwitcher from '../../components/common/ThemeSwitcher';
import Button from '../../components/common/Button';
import { useToast } from '../../components/common/useToast';
import { triggerHaptic } from '../../hooks/useHaptic';
import useSoundNotification from '../../hooks/useSoundNotification';
import { authApi } from '../../api/authApi';
import { useAuthStore } from '../../store/authStore';
import type { EmergencyContact } from '../../types';

const SettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { playNewOfferSound } = useSoundNotification();
  const { user, updateUser } = useAuthStore();

  const [contacts, setContacts] = useState<EmergencyContact[]>(() => user?.emergencyContacts ?? []);
  const [autoShareSos, setAutoShareSos] = useState<boolean>(() => user?.autoShareSos ?? true);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('+998');

  useEffect(() => {
    if (user?.emergencyContacts) setContacts(user.emergencyContacts);
    if (typeof user?.autoShareSos === 'boolean') setAutoShareSos(user.autoShareSos);
  }, [user?.emergencyContacts, user?.autoShareSos]);

  const { data: freshProfile } = useQuery({
    queryKey: ['myProfile'],
    queryFn: authApi.getProfile,
  });

  useEffect(() => {
    if (!freshProfile) return;
    updateUser({
      gender: freshProfile.gender ?? null,
      emergencyContacts: freshProfile.emergencyContacts ?? [],
      autoShareSos: freshProfile.autoShareSos ?? true,
    });
  }, [freshProfile, updateUser]);

  const { data: blockedUsers = [] } = useQuery({
    queryKey: ['blockedUsers'],
    queryFn: authApi.getBlockedUsers,
  });

  const saveSafetyMutation = useMutation({
    mutationFn: authApi.updateSafetySettings,
    onSuccess: (updated) => {
      updateUser({
        emergencyContacts: updated.emergencyContacts,
        autoShareSos: updated.autoShareSos,
      });
      showToast('Xavfsizlik sozlamalari saqlandi', 'success');
    },
    onError: (err: unknown) =>
      showToast((err as any)?.response?.data?.message || 'Saqlashda xatolik', 'error'),
  });

  const unblockMutation = useMutation({
    mutationFn: authApi.unblockPeer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blockedUsers'] });
      showToast("Foydalanuvchi blokdan chiqarildi", 'info');
    },
  });

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = contactName.trim();
    const cleanPhone = contactPhone.trim();
    if (!cleanName || cleanPhone.replace(/[\s()-]/g, '').length < 9) {
      showToast('Ism va to‘g‘ri telefon raqamini kiriting', 'error');
      return;
    }
    if (contacts.length >= 3) {
      showToast('Maksimum 3 ta ishonchli kontakt qo‘shish mumkin', 'error');
      return;
    }
    const next = [...contacts, { name: cleanName, phoneNumber: cleanPhone }];
    setContacts(next);
    setContactName('');
    setContactPhone('+998');
    saveSafetyMutation.mutate({ emergencyContacts: next, autoShareSos });
  };

  const handleRemoveContact = (idx: number) => {
    const next = contacts.filter((_, i) => i !== idx);
    setContacts(next);
    saveSafetyMutation.mutate({ emergencyContacts: next, autoShareSos });
  };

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

      {/* Emergency / Trusted Contacts */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck size={16} className="text-emerald-500" />
            Ishonchli kontaktlar ({contacts.length}/3)
          </h3>
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoShareSos}
              onChange={(e) => {
                const nextVal = e.target.checked;
                setAutoShareSos(nextVal);
                saveSafetyMutation.mutate({ autoShareSos: nextVal });
              }}
              className="accent-amber-500"
            />
            SOS da ulashish
          </label>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Safar boshlanganda yoki SOS bosilganda jonli kuzatish havolasini tezkor yuborish uchun yaqin insonlaringizni qo&apos;shing.
        </p>

        {contacts.length > 0 && (
          <div className="space-y-2">
            {contacts.map((c, idx) => (
              <div key={`${c.phoneNumber}-${idx}`} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{c.name}</p>
                  <p className="text-[11px] font-mono text-[var(--text-secondary)]">{c.phoneNumber}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveContact(idx)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                  aria-label="Kontaktni o'chirish"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {contacts.length < 3 && (
          <form onSubmit={handleAddContact} className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Ism (masalan: Akam)"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="input-base !text-xs !py-2"
              />
              <input
                type="tel"
                placeholder="+998901234567"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="input-base !text-xs !py-2 font-mono"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              size="sm"
              fullWidth
              loading={saveSafetyMutation.isPending}
              leftIcon={<UserPlus size={14} />}
            >
              Kontakt qo&apos;shish
            </Button>
          </form>
        )}
      </div>

      {/* Blocked Users */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3">
        <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
          <ShieldBan size={16} className="text-rose-500" />
          Qora ro&apos;yxat ({blockedUsers.length})
        </h3>
        {blockedUsers.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">Hozircha bloklangan foydalanuvchilar yo&apos;q.</p>
        ) : (
          <div className="space-y-2">
            {blockedUsers.map((u) => (
              <div key={u._id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">
                    {[u.firstName, u.lastName].filter(Boolean).join(' ') || 'Foydalanuvchi'}
                  </p>
                  <p className="text-[10px] uppercase text-[var(--text-secondary)]">{u.role}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  loading={unblockMutation.isPending}
                  onClick={() => unblockMutation.mutate(u._id)}
                >
                  Chiqarish
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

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
