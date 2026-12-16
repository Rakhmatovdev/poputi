import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, PhoneCall, X, Share2, MapPin, AlertTriangle } from 'lucide-react';
import { useGeolocation } from '../../hooks/useGeolocation';
import RideSos from '../ride/RideSos';
import { useToast } from './useToast';

interface SosButtonProps {
  rideId?: string;
  rideInfo?: { startAddress?: string; endAddress?: string; driverName?: string };
  inline?: boolean;
}

export const SosButton: React.FC<SosButtonProps> = ({ rideId, rideInfo, inline = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { showToast } = useToast();
  const { lat, lng } = useGeolocation(undefined, isOpen);
  const currentLocation = lat != null && lng != null ? { lat, lng } : undefined;

  const handleShareLocation = async () => {
    const locText = currentLocation
      ? `https://maps.google.com/?q=${currentLocation.lat},${currentLocation.lng}`
      : 'Joylashuv noma\'lum';
    const text = `🚨 SHOSHILINCH SOS XABARI!\nYo'l-Yo'lakay safaridaman.\n📍 Joylashuv: ${locText}\n🚖 Marshrut: ${rideInfo?.startAddress || ''} → ${rideInfo?.endAddress || ''}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'SOS Favqulodda Xabar', text });
      } catch {
        // User cancelled
      }
    } else {
      navigator.clipboard.writeText(text);
      showToast("SOS xabari va koordinatalar nusxalandi!", 'success');
    }
  };

  return (
    <>
      {/* SOS Trigger Button */}
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setIsOpen(true)}
        type="button"
        title="Favqulodda yordam (SOS)"
        className={
          inline
            ? 'h-9 px-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-500 hover:bg-rose-500/20 font-extrabold text-[11px] flex items-center gap-1 transition-colors shrink-0'
            : 'journey-sos'
        }
      >
        <ShieldAlert size={15} />
        <span>SOS</span>
      </motion.button>

      {/* SOS Modal */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70 backdrop-blur-md"
            onClick={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}
          >
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40 }}
              className="w-full max-h-[90dvh] overflow-y-auto max-w-sm bg-[var(--surface-1)] border border-rose-500/30 rounded-3xl shadow-2xl p-5 space-y-5"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-[var(--text-primary)]">Favqulodda Yordam (SOS)</h3>
                    <p className="text-[10px] text-[var(--text-secondary)]">Xavfsizlik markazi</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-xl hover:bg-[var(--surface-2)] text-[var(--text-secondary)]"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Emergency Call Buttons */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase">Tezkor chaqiruv xizmatlari</p>
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href="tel:102"
                    className="p-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500/20 font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <PhoneCall size={16} />
                    <span>102 (Militsiya)</span>
                  </a>
                  <a
                    href="tel:103"
                    className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <PhoneCall size={16} />
                    <span>103 (Tez yordam)</span>
                  </a>
                  <a
                    href="tel:1050"
                    className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 hover:bg-amber-500/20 font-bold text-xs flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <PhoneCall size={16} />
                    <span>1050 (FVV)</span>
                  </a>
                </div>
              </div>

              {rideId && <RideSos rideId={rideId} />}

              {/* Share Live Location */}
              <div className="p-3 bg-[var(--surface-2)] rounded-2xl space-y-2.5 border border-[var(--border)]">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <MapPin size={15} className="text-amber-400" />
                  <span>Geolokatsiyani Ulashish</span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Yaqinlaringizga hozirgi joylashuv va safar ma'lumotlarini SMS/Telegram orqali yuboring.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleShareLocation}
                    className="py-2.5 px-3 rounded-xl bg-amber-500 text-black font-bold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                  >
                    <Share2 size={14} />
                    <span>Ulashish</span>
                  </button>
                  <a
                    href={`sms:?body=${encodeURIComponent(
                      `🚨 SOS XABAR: Yo'l-Yo'lakay safaridaman. Joylashuv: ${
                        currentLocation ? `https://maps.google.com/?q=${currentLocation.lat},${currentLocation.lng}` : 'Noma\'lum'
                      } Marshrut: ${rideInfo?.startAddress || ''} -> ${rideInfo?.endAddress || ''}`
                    )}`}
                    className="py-2.5 px-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border)] text-[var(--text-primary)] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <span>💬 Tezkor SMS</span>
                  </a>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default SosButton;
