import LegalLinks from '../../components/common/LegalLinks';
import { useAuth } from '../../hooks/useAuth';
import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award, BadgeCheck, Camera, Car, Clock, Edit2, LogOut, Save, Star, Trash2, X
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useSavedRoutes } from '../../store/savedRoutes';
import { authApi } from '../../api/authApi';
import { driverApi } from '../../api/driverApi';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useToast } from '../../components/common/useToast';
import { useConfirm } from '../../components/common/useConfirm';

const getErr = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={13}
          className={s <= Math.round(value) ? 'text-amber-400 fill-amber-400' : 'text-[var(--border)]'}
        />
      ))}
      <span className="ml-1 text-xs font-bold text-amber-400">{value.toFixed(1)}</span>
    </div>
  );
}

const ProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { user, logout, updateUser } = useAuthStore();
  const { logout: endSession } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Profile edit state
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [gender, setGender] = useState<'male' | 'female' | ''>(user?.gender ?? '');

  // Driver registration state
  const [showDriverReg, setShowDriverReg] = useState(false);
  const [carBrand, setCarBrand] = useState('');
  const [carColor, setCarColor] = useState('');
  const [carNumber, setCarNumber] = useState('');
  const [carYear, setCarYear] = useState(String(new Date().getFullYear()));
  const [totalSeats, setTotalSeats] = useState('4');
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [carFile, setCarFile] = useState<File | null>(null);

  // Driver car edit state
  const [editingCar, setEditingCar] = useState(false);
  const [editCarBrand, setEditCarBrand] = useState('');
  const [editCarColor, setEditCarColor] = useState('');
  const [editCarNumber, setEditCarNumber] = useState('');
  const [editCarYear, setEditCarYear] = useState('');
  const [editTotalSeats, setEditTotalSeats] = useState('');
  const [editLicenseExpiry, setEditLicenseExpiry] = useState('');
  const [editInsuranceExpiry, setEditInsuranceExpiry] = useState('');
  const [editInspectionExpiry, setEditInspectionExpiry] = useState('');

  const { data: driverProfileFull } = useQuery({
    queryKey: ['driverProfileFull'],
    queryFn: () => driverApi.getMyProfileFull(),
    enabled: user?.role === 'driver',
  });
  const driverProfile = driverProfileFull?.driverProfile;
  const docAlerts = driverProfileFull?.docAlerts ?? [];

  // Sync car edit fields when driverProfile loads
  useEffect(() => {
    if (driverProfile && !editingCar) {
      setEditCarBrand((driverProfile as any).carBrand || '');
      setEditCarColor((driverProfile as any).carColor || '');
      setEditCarNumber((driverProfile as any).carNumber || '');
      setEditCarYear(String((driverProfile as any).carYear || new Date().getFullYear()));
      setEditTotalSeats(String((driverProfile as any).totalSeats || 4));
      setEditLicenseExpiry((driverProfile as any).licenseExpiry ? String((driverProfile as any).licenseExpiry).slice(0, 10) : '');
      setEditInsuranceExpiry((driverProfile as any).insuranceExpiry ? String((driverProfile as any).insuranceExpiry).slice(0, 10) : '');
      setEditInspectionExpiry((driverProfile as any).inspectionExpiry ? String((driverProfile as any).inspectionExpiry).slice(0, 10) : '');
    }
  }, [driverProfile, editingCar]);

  // Avatar upload mutation
  const avatarMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      return authApi.updateProfile(formData);
    },
    onSuccess: (data: any) => {
      updateUser({ avatar: data.avatar });
      showToast('Rasm yangilandi', 'success');
    },
    onError: (err: unknown) => showToast(getErr(err, 'Rasm yuklanmadi'), 'error'),
  });

  // Profile name mutation
  const updateProfileMutation = useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (data: any) => {
      updateUser({ firstName: data.firstName, lastName: data.lastName, gender: data.gender ?? null });
      showToast('Profil yangilandi', 'success');
    },
    onError: (err: unknown) => showToast(getErr(err, 'Profil yangilanmadi'), 'error'),
  });

  // Driver car update mutation
  const updateCarMutation = useMutation({
    mutationFn: driverApi.updateDriverProfile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driverProfile'] });
      queryClient.invalidateQueries({ queryKey: ['driverProfileFull'] });
      setEditingCar(false);
      showToast('Mashina ma\'lumotlari yangilandi', 'success');
    },
    onError: (err: unknown) => showToast(getErr(err, 'Yangilanmadi'), 'error'),
  });

  // Driver registration mutation
  const registerDriverMutation = useMutation({
    mutationFn: driverApi.registerDriverProfile,
    onSuccess: () => {
      updateUser({ role: 'driver' });
      showToast('Haydovchi profili tasdiqlashga yuborildi', 'success');
      setShowDriverReg(false);
      navigate('/driver');
    },
    onError: (err: unknown) => showToast(getErr(err, 'Haydovchi profili yaratilmadi'), 'error'),
  });

  const handleAvatarClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) avatarMutation.mutate(file);
    e.target.value = '';
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfileMutation.mutate({ firstName, lastName, gender: gender || null } as any);
  };

  const handleSaveCar = (e: React.FormEvent) => {
    e.preventDefault();
    updateCarMutation.mutate({
      carBrand: editCarBrand,
      carColor: editCarColor,
      carNumber: editCarNumber,
      carYear: Number(editCarYear),
      totalSeats: Number(editTotalSeats),
      licenseExpiry: editLicenseExpiry || null,
      insuranceExpiry: editInsuranceExpiry || null,
      inspectionExpiry: editInspectionExpiry || null,
    });
  };

  const handleRegisterDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!carBrand || !carColor || !carNumber || !carYear || !totalSeats) {
      showToast('Mashina ma\'lumotlarini to\'liq kiriting', 'error');
      return;
    }
    registerDriverMutation.mutate({
      carBrand, carColor, carNumber,
      carYear: Number(carYear),
      totalSeats: Number(totalSeats),
      ...(licenseFile ? { licenseImage: licenseFile } : {}),
      ...(carFile ? { carImage: carFile } : {}),
    });
  };

  const handleLogout = async () => { await endSession(); navigate('/login'); };

  const deleteAccountMutation = useMutation({
    mutationFn: authApi.deleteAccount,
    onSuccess: () => {
      if (user) useSavedRoutes.getState().clearAccount(user._id);
      showToast("Hisobingiz o'chirildi", 'success');
      logout();
      navigate('/login');
    },
    onError: (err: unknown) => showToast(getErr(err, "Hisobni o'chirib bo'lmadi"), 'error'),
  });

  const handleDeleteAccount = async () => {
    const confirmed = await confirm({
      title: "Hisobni o'chirish",
      message: "Bu amalni orqaga qaytarib bo'lmaydi. Hisobingizni butunlay o'chirmoqchimisiz?",
      confirmLabel: "O'chirish",
      variant: 'danger',
    });
    if (confirmed) deleteAccountMutation.mutate();
  };

  const avatarSrc = user?.avatar
    ? (user.avatar.startsWith('http') ? user.avatar : `${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:4000'}${user.avatar}`)
    : null;

  const initials = [user?.firstName, user?.lastName]
    .filter(Boolean).map((n) => n![0].toUpperCase()).join('') || '?';

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      <h2 className="font-display font-bold text-2xl">{t('profile.title')}</h2>

      {/* ── Avatar + Info card ── */}
      <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
        <div className="flex items-center gap-4">
          {/* Clickable avatar */}
          <div className="relative flex-shrink-0 cursor-pointer group" onClick={handleAvatarClick}>
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[var(--accent)]/10 flex items-center justify-center text-xl font-black text-[var(--accent)]">
              {avatarSrc
                ? <img src={avatarSrc} alt="avatar" className="w-full h-full object-cover" />
                : initials
              }
            </div>
            <div className="absolute inset-0 rounded-2xl bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              {avatarMutation.isPending
                ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                : <Camera size={16} className="text-white" />}
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="font-display font-bold text-lg leading-tight">
              {user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Ism kiritilmagan'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-mono mt-0.5">{user?.phoneNumber}</p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="px-2 py-0.5 rounded-full bg-[var(--border)] text-[var(--text-secondary)] text-[10px] font-bold uppercase tracking-wide">
                {user?.role}
              </span>
              {user?.role === 'driver' && driverProfile && (
                <>
                  <StarRating value={driverProfile.rating ?? 5} />
                  <span className="text-[10px] text-[var(--text-secondary)]">{driverProfile.totalRides || 0} safar</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Driver approval badge */}
        {user?.role === 'driver' && driverProfile && (
          <div className={`mt-4 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold ${
            driverProfile.isApproved
              ? 'bg-emerald-500/10 text-emerald-400'
              : 'bg-amber-500/10 text-amber-400'
          }`}>
            {driverProfile.isApproved
              ? <><BadgeCheck size={14} /> Tasdiqlangan haydovchi</>
              : <><Clock size={14} /> Admin tasdiqini kutmoqda</>
            }
          </div>
        )}
      </div>

      {/* ── Edit name ── */}
      <form onSubmit={handleSaveName} className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4 glass">
        <h4 className="font-bold text-sm">Shaxsiy ma&apos;lumotlar</h4>
        <div className="grid grid-cols-2 gap-3">
          <Input label={t('auth.profile.firstName')} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          <Input label={t('auth.profile.lastName')} value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">Jins (&ldquo;Faqat ayollar uchun&rdquo; safari uchun)</span>
          <select
            className="input-base !text-xs"
            value={gender}
            onChange={(e) => setGender(e.target.value as 'male' | 'female' | '')}
          >
            <option value="">Ko&apos;rsatilmagan</option>
            <option value="male">Erkak</option>
            <option value="female">Ayol</option>
          </select>
        </label>
        <Button type="submit" variant="primary" className="w-full py-2.5 rounded-xl font-bold text-xs" loading={updateProfileMutation.isPending}>
          {t('profile.save')}
        </Button>
      </form>

      {/* ── Driver: Car info / edit ── */}
      {user?.role === 'driver' && driverProfile && (
        <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm space-y-4 glass">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm flex items-center gap-1.5">
              <Car size={16} className="text-[var(--accent)]" />
              <span>Mashina ma'lumotlari</span>
            </h4>
            {!editingCar && (
              <button
                type="button"
                onClick={() => setEditingCar(true)}
                className="flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
              >
                <Edit2 size={13} /> Tahrirlash
              </button>
            )}
          </div>

          <AnimatePresence mode="wait">
            {editingCar ? (
              <motion.form
                key="edit-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                onSubmit={handleSaveCar}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Mashina modeli" value={editCarBrand} onChange={(e) => setEditCarBrand(e.target.value)} required />
                  <Input label="Rangi" value={editCarColor} onChange={(e) => setEditCarColor(e.target.value)} required />
                  <Input label="Davlat raqami" value={editCarNumber} onChange={(e) => setEditCarNumber(e.target.value.toUpperCase())} required />
                  <Input label="Yili" type="number" min="1990" max={String(new Date().getFullYear() + 1)} value={editCarYear} onChange={(e) => setEditCarYear(e.target.value)} required />
                  <Input label="O'rindiqlar" type="number" min="1" max="8" value={editTotalSeats} onChange={(e) => setEditTotalSeats(e.target.value)} required />
                  <Input label="Guvohnoma muddati" type="date" value={editLicenseExpiry} onChange={(e) => setEditLicenseExpiry(e.target.value)} />
                  <Input label="Sug'urta muddati" type="date" value={editInsuranceExpiry} onChange={(e) => setEditInsuranceExpiry(e.target.value)} />
                  <Input label="Texnik ko'rik muddati" type="date" value={editInspectionExpiry} onChange={(e) => setEditInspectionExpiry(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingCar(false)}
                    className="flex-1 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold hover:bg-[var(--surface-2)] transition-colors flex items-center justify-center gap-1"
                  >
                    <X size={14} /> Bekor qilish
                  </button>
                  <Button type="submit" variant="primary" className="flex-1 py-2.5 rounded-xl text-xs font-bold" loading={updateCarMutation.isPending}>
                    <Save size={14} className="mr-1" /> Saqlash
                  </Button>
                </div>
              </motion.form>
            ) : (
              <motion.div
                key="view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-3 gap-2 text-xs"
              >
                {[
                  { label: 'Model', value: driverProfile.carBrand },
                  { label: 'Rang', value: driverProfile.carColor },
                  { label: 'Raqam', value: driverProfile.carNumber },
                  { label: 'Yil', value: driverProfile.carYear },
                  { label: 'O\'rindiqlar', value: `${driverProfile.totalSeats} ta` },
                  { label: 'Safarlar', value: driverProfile.totalRides || 0 },
                ].map((item) => (
                  <div key={item.label} className="p-3 bg-[var(--surface-2)] rounded-xl">
                    <p className="text-[9px] text-[var(--text-secondary)] font-bold uppercase mb-0.5">{item.label}</p>
                    <p className="font-bold truncate">{item.value ?? '-'}</p>
                  </div>
                ))}
                {docAlerts.length > 0 && (
                  <div className="col-span-3 mt-1 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 space-y-1">
                    <p className="font-bold text-xs">⚠️ Hujjat muddati eslatmasi</p>
                    {docAlerts.map((a) => (
                      <p key={a.key} className="text-[11px]">
                        {a.label}: {a.daysLeft < 0 ? `${Math.abs(a.daysLeft)} kun oldin tugagan` : `${a.daysLeft} kun qoldi`}
                      </p>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── User: Driver registration promo ── */}
      {user?.role !== 'driver' && (
        !showDriverReg ? (
          <div className="p-5 bg-gradient-to-br from-amber-500/10 to-orange-500/5 border border-amber-500/20 rounded-2xl text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
              <Car size={24} />
            </div>
            <div>
              <h4 className="font-bold text-sm">Haydovchi bo'ling!</h4>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-xs mx-auto">
                O'z mashinangiz bormi? Buyurtmalarni qabul qiling va pul ishlang.
              </p>
            </div>
            <Button onClick={() => setShowDriverReg(true)} variant="secondary" className="w-full py-2.5 rounded-xl text-xs font-bold border-amber-500/30">
              Haydovchi sifatida ro'yxatdan o'tish
            </Button>
          </div>
        ) : (
          <AnimatePresence>
            <motion.form
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleRegisterDriver}
              className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-4 glass"
            >
              <h4 className="font-bold text-sm flex items-center gap-2"><Award size={16} className="text-[var(--accent)]" /> Mashina ma'lumotlari</h4>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Mashina modeli" placeholder="Chevrolet Cobalt" value={carBrand} onChange={(e) => setCarBrand(e.target.value)} required />
                <Input label="Rangi" placeholder="Oq, Qora..." value={carColor} onChange={(e) => setCarColor(e.target.value)} required />
                <Input label="Davlat raqami" placeholder="01A777AA" value={carNumber} onChange={(e) => setCarNumber(e.target.value.toUpperCase())} required />
                <Input label="Ishlab chiqarilgan yil" type="number" min="1990" max={String(new Date().getFullYear() + 1)} value={carYear} onChange={(e) => setCarYear(e.target.value)} required />
                <Input label="Jami o'rindiqlar" type="number" min="1" max="8" value={totalSeats} onChange={(e) => setTotalSeats(e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Prava rasmi (ixtiyoriy)</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setLicenseFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-[11px] text-[var(--text-secondary)] file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-[var(--surface-2)] file:text-[var(--text-primary)]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Mashina rasmi (ixtiyoriy)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCarFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-[11px] text-[var(--text-secondary)] file:mr-2 file:py-1.5 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-[var(--surface-2)] file:text-[var(--text-primary)]"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <Button type="button" onClick={() => setShowDriverReg(false)} variant="secondary" className="flex-1 py-2.5 rounded-xl text-xs font-semibold">{t('common.cancel')}</Button>
                <Button type="submit" variant="primary" className="flex-1 py-2.5 rounded-xl font-bold text-xs" loading={registerDriverMutation.isPending}>Ro'yxatdan o'tish</Button>
              </div>
            </motion.form>
          </AnimatePresence>
        )
      )}

      <LegalLinks />
      {/* ── Logout ── */}
      <Button
        onClick={handleLogout}
        variant="secondary"
        className="w-full py-3 rounded-xl font-bold text-xs text-rose-500 hover:bg-rose-500/5 border border-rose-500/10 flex items-center justify-center gap-2"
      >
        <LogOut size={16} />
        <span>{t('profile.logout')}</span>
      </Button>

      {/* ── Delete account ── */}
      <Button
        onClick={handleDeleteAccount}
        variant="secondary"
        loading={deleteAccountMutation.isPending}
        className="w-full py-3 rounded-xl font-bold text-xs text-[var(--text-secondary)] hover:bg-rose-500/5 hover:text-rose-500 border border-[var(--border)] flex items-center justify-center gap-2"
      >
        <Trash2 size={16} />
        <span>{t('profile.deleteAccount')}</span>
      </Button>
    </div>
  );
};

export default ProfilePage;
