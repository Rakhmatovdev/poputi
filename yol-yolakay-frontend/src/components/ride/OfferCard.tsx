import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Phone, Check, X, Star, Car, Users, MessageSquare, ShieldCheck, HandCoins } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Avatar from '../common/Avatar';
import type { Offer } from '../../types';

import { triggerHaptic } from '../../hooks/useHaptic';

interface OfferCardProps {
  offer: Offer;
  onAccept?: () => void;
  onReject?: () => void;
  onCounterOffer?: (price: number, message?: string) => void;
  onOpenChat?: () => void;
  isLoading?: boolean;
  isCheapest?: boolean;
  rideAmenities?: {
    ac?: boolean;
    luggage?: boolean;
    femaleOnly?: boolean;
    nonSmoking?: boolean;
  };
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('uz-UZ').format(price);
}

export const OfferCard: React.FC<OfferCardProps> = React.memo(({
  offer,
  onAccept,
  onReject,
  onCounterOffer,
  onOpenChat,
  isLoading,
  isCheapest,
  rideAmenities,
}) => {
  const { t } = useTranslation();
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterPrice, setCounterPrice] = useState(String(Math.max(1000, offer.offeredPrice - 5000)));
  const [counterNote, setCounterNote] = useState('');
  const driver = offer.driver;
  const rating = offer.carInfo.rating ?? offer.driverProfile?.rating;
  const isVerified = offer.driverProfile?.isApproved;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      whileHover={{
        y: -3,
        boxShadow: '0 12px 40px rgba(255, 176, 32, 0.15)',
      }}
      className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-1)] shadow-card transition-all duration-300"
    >
      {/* Top accent glow */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[var(--accent)]/60 to-transparent" />

      <div className="p-5">
        {isCheapest && (
          <div className="mb-3 inline-flex items-center rounded-md bg-emerald-500/10 px-2 py-1 text-[10px] font-bold uppercase text-emerald-500">
            Eng arzon taklif
          </div>
        )}

        {/* Driver info row */}
        <div className="flex items-center gap-3 mb-4">
          <Avatar
            firstName={driver.firstName}
            lastName={driver.lastName}
            src={driver.avatar}
            size="lg"
            isOnline={driver.isOnline}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-semibold text-[var(--text-primary)] truncate">
                {driver.firstName} {driver.lastName}
              </h3>
              {isVerified && (
                <span title="Tasdiqlangan Haydovchi">
                  <ShieldCheck size={16} className="text-sky-400 shrink-0" />
                </span>
              )}
              {driver.isOnline && (
                <span className="shrink-0 flex items-center gap-1 text-xs text-[#00C2A8] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00C2A8] animate-pulse-dot" />
                  {t('offers.online')}
                </span>
              )}
            </div>

            {/* Star rating + total rides */}
            <div className="flex items-center gap-2 mt-0.5">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={11}
                    className={rating && star <= Math.round(rating) ? 'text-amber-400' : 'text-[var(--border)]'}
                    fill={rating && star <= Math.round(rating) ? '#fbbf24' : 'transparent'}
                  />
                ))}
                <span className="text-xs font-bold text-[var(--text-secondary)] ml-1">
                  {rating?.toFixed(1) || '–'}
                </span>
              </div>
              {offer.driverProfile?.totalRides != null && offer.driverProfile.totalRides > 0 && (
                <span className="text-[10px] text-[var(--text-secondary)] flex items-center gap-1 border-l border-[var(--border)] pl-2">
                  <span className="text-[var(--accent)] font-bold">{offer.driverProfile.totalRides}</span>
                  <span>safar</span>
                </span>
              )}
            </div>
          </div>

          {/* Action buttons (Chat & Call) */}
          <div className="flex items-center gap-2">
            {onOpenChat && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenChat();
                }}
                className="w-10 h-10 rounded-2xl bg-[var(--accent)]/10 border border-[var(--accent)]/20 flex items-center justify-center text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
                aria-label="Chat"
              >
                <MessageSquare size={18} />
              </button>
            )}
            {offer.status === 'accepted' && driver.phoneNumber && (
              <a
                href={`tel:${driver.phoneNumber}`}
                aria-label={t('ridesUx.callDriver')}
                onClick={(e) => e.stopPropagation()}
                className="w-10 h-10 rounded-2xl bg-[#00C2A8]/10 border border-[#00C2A8]/20 flex items-center justify-center text-[#00C2A8] hover:bg-[#00C2A8]/20 transition-colors"
              >
                <Phone size={18} />
              </a>
            )}
          </div>
        </div>

        {/* Car info */}
        <div className="flex items-center gap-2 mb-4 px-3 py-2.5 bg-[var(--surface-2)] rounded-2xl">
          <Car size={16} className="text-[var(--text-secondary)]" />
          <span className="text-sm text-[var(--text-primary)] font-medium">
            {offer.carInfo.brand}
            {offer.carInfo.year ? ', ' + offer.carInfo.year : ''}
            {' • '}
            {offer.carInfo.color}
          </span>
          <span className="ml-auto text-sm font-mono text-[var(--accent)] font-semibold">
            {offer.carInfo.number}
          </span>
        </div>

        {offer.estimatedMinutes && (
          <div className="flex items-center gap-1.5 mb-3 text-xs text-[var(--text-secondary)]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Taxminiy yetib kelish: ~{offer.estimatedMinutes} daqiqa</span>
          </div>
        )}

        {/* Price + seats */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-3xl font-black text-[var(--accent)] font-display leading-none">
              {formatPrice(offer.offeredPrice)}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">so&apos;m</p>
          </div>

          <div className="flex items-center gap-2 px-3 py-2 bg-[var(--surface-2)] rounded-2xl">
            <Users size={16} className="text-[var(--text-secondary)]" />
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {offer.availableSeats}
              {offer.carInfo.totalSeats ? ' / ' + offer.carInfo.totalSeats : ''}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">{t('offers.seats')}</span>
          </div>
        </div>

        {/* Dynamic Travel Amenities Badges (only shown when ride specifies amenities) */}
        {rideAmenities && Object.values(rideAmenities).some(Boolean) && (
          <div className="flex gap-1.5 flex-wrap mb-3">
            {rideAmenities.ac && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">
                ❄️ Konditsioner
              </span>
            )}
            {rideAmenities.luggage && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">
                🧳 Katta yukxona
              </span>
            )}
            {rideAmenities.nonSmoking && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                🚭 Chekilmaydi
              </span>
            )}
            {rideAmenities.femaleOnly && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-400 border border-purple-500/20">
                👩 Ayollar uchun
              </span>
            )}
          </div>
        )}

        {offer.message && (
          <p className="mb-4 rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-secondary)]">
            {offer.message}
          </p>
        )}

        {offer.counterOffer && (
          <div
            className={`mb-4 rounded-xl px-3 py-2 text-xs border ${
              offer.counterOffer.status === 'accepted'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                : offer.counterOffer.status === 'rejected'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-500'
            }`}
          >
            <div className="flex items-center justify-between gap-2 font-bold">
              <span>Qarshi taklif: {formatPrice(offer.counterOffer.price)} so&apos;m</span>
              <span>
                {offer.counterOffer.status === 'pending'
                  ? 'Kutilmoqda'
                  : offer.counterOffer.status === 'accepted'
                    ? 'Qabul qilindi'
                    : 'Rad etildi'}
              </span>
            </div>
            {offer.counterOffer.message && (
              <p className="mt-1 opacity-85">{offer.counterOffer.message}</p>
            )}
          </div>
        )}

        {/* Action buttons */}
        {(onAccept || onReject || onCounterOffer) && offer.status === 'pending' && (
          <div className="space-y-2.5">
            <div className="flex gap-2.5">
              {onReject && (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => { triggerHaptic(15); onReject(); }}
                  disabled={isLoading}
                  className="flex-1 flex items-center justify-center gap-1.5 py-3.5 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] hover:bg-rose-500/5 hover:text-rose-400 hover:border-rose-400/30 transition-all font-semibold text-sm disabled:opacity-50"
                >
                  <X size={16} />
                  {t('offers.reject')}
                </motion.button>
              )}
              {onCounterOffer && offer.counterOffer?.status !== 'pending' && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setCounterOpen((v) => !v)}
                  disabled={isLoading}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-3.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 transition-all font-semibold text-sm disabled:opacity-50"
                  title="Boshqa narx taklif qilish"
                >
                  <HandCoins size={16} />
                  Savdo
                </motion.button>
              )}
              {onAccept && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  whileHover={{ scale: 1.01 }}
                  onClick={() => { triggerHaptic([20, 40, 20]); onAccept(); }}
                  disabled={isLoading}
                  className="flex-[2] flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-[var(--accent)] to-[#ff8c3a] text-white font-bold shadow-lg transition-all text-sm disabled:opacity-60"
                  style={{ boxShadow: '0 8px 24px rgba(255,107,26,0.3)' }}
                >
                  {isLoading ? (
                    <>
                      <svg className="animate-spin" width={18} height={18} viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeDasharray="31.4" strokeDashoffset="10" />
                      </svg>
                      Qabul qilinmoqda...
                    </>
                  ) : (
                    <>
                      <Check size={18} />
                      {t('offers.accept')}
                    </>
                  )}
                </motion.button>
              )}
            </div>

            {counterOpen && onCounterOffer && (
              <div className="p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2 animate-fade-in">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={counterPrice}
                    onChange={(e) => setCounterPrice(e.target.value)}
                    placeholder="Taklif narxi"
                    className="input-base !text-xs !py-2"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={counterNote}
                    onChange={(e) => setCounterNote(e.target.value)}
                    placeholder="Izoh (ixtiyoriy)"
                    className="input-base !text-xs !py-2"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCounterOpen(false)}
                    className="flex-1 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Bekor
                  </button>
                  <button
                    type="button"
                    disabled={isLoading || Number(counterPrice) < 1000}
                    onClick={() => {
                      const val = Number(counterPrice);
                      if (Number.isFinite(val) && val >= 1000) {
                        triggerHaptic(15);
                        onCounterOffer(val, counterNote.trim() || undefined);
                        setCounterOpen(false);
                      }
                    }}
                    className="flex-1 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold disabled:opacity-50"
                  >
                    Yuborish
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {offer.status === 'accepted' && (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-sm"
            style={{
              background: 'rgba(16,185,129,0.08)',
              border: '1px solid rgba(16,185,129,0.25)',
              color: '#10b981',
              boxShadow: '0 4px 16px rgba(16,185,129,0.12)',
            }}
          >
            <Check size={18} />
            Qabul qilingan — Haydovchi yo'lda!
          </motion.div>
        )}
      </div>
    </motion.div>
  );
});

OfferCard.displayName = 'OfferCard';

export default OfferCard;
