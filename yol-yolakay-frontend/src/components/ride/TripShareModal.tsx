import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Share2, Send, Copy, PhoneCall, Check } from 'lucide-react';
import { useToast } from '../common/useToast';
import RideSos from './RideSos';
import type { Ride } from '../../types';

interface TripShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  ride: Ride;
}

export const TripShareModal: React.FC<TripShareModalProps> = ({ isOpen, onClose, ride }) => {
  const { showToast } = useToast();
  const [copied, setCopied] = React.useState(false);

  if (!isOpen) return null;

  const shareUrl = `${window.location.origin}/offers/${ride._id}`;
  const shareText = `Yo'l-Yo'lakay: Mening ${ride.originCity || 'Toshkent'} → ${
    ride.destinationCity || 'Borish manzil'
  } safarim ${shareUrl}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    showToast('Safar havolasi nusxalandi!', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  const handleShareTelegram = () => {
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(
      `Yo'l-Yo'lakay: Mening ${ride.originCity || 'Toshkent'} → ${
        ride.destinationCity || 'Borish'
      } safarim`
    )}`;
    window.open(tgUrl, '_blank');
  };

  const handleShareWhatsapp = () => {
    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ type: 'spring', damping: 25 }}
          className="w-full max-w-md bg-[var(--surface-1)] border border-[var(--border)] rounded-3xl shadow-2xl overflow-hidden p-5 space-y-5"
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
                <Share2 size={20} />
              </div>
              <div>
                <h3 className="font-bold text-base text-[var(--text-primary)]">Safarni Ulashish</h3>
                <p className="text-xs text-[var(--text-secondary)]">Xavfsizlik va jonli kuzatuv</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--border)] transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X size={20} />
            </button>
          </div>

          {/* Trip Summary Card */}
          <div className="p-3.5 bg-[var(--surface-2)] rounded-2xl border border-[var(--border)] text-xs space-y-1">
            <p className="font-bold text-[var(--text-primary)]">
              {ride.originCity || 'Toshkent'} → {ride.destinationCity || 'Borish manzil'}
            </p>
            <p className="text-[var(--text-secondary)] truncate">
              📍 Qayerdan: {ride.startPoint.address}
            </p>
            <p className="text-[var(--text-secondary)] truncate">
              🏁 Qayerga: {ride.endPoint.address}
            </p>
          </div>

          {/* Social Share Buttons */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase">
              Ulashish ilovasini tanlang
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleShareTelegram}
                className="py-3 px-4 rounded-2xl bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all min-h-[48px]"
              >
                <Send size={16} />
                <span>Telegram</span>
              </button>

              <button
                type="button"
                onClick={handleShareWhatsapp}
                className="py-3 px-4 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold text-xs flex items-center justify-center gap-2 transition-all min-h-[48px]"
              >
                <PhoneCall size={16} />
                <span>WhatsApp</span>
              </button>
            </div>

            {/* Copy Link Input */}
            <div className="flex items-center gap-2 mt-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                className="min-w-0 flex-1 input-base text-xs py-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl truncate"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="p-3 rounded-xl bg-[var(--accent)] text-[var(--text-primary)] hover:opacity-90 font-semibold text-xs flex items-center justify-center gap-1 shrink-0 min-h-[44px]"
              >
                {copied ? <Check size={16} className="text-emerald-300" /> : <Copy size={16} />}
                <span>{copied ? 'Nusxalandi' : 'Nusxalash'}</span>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)]">
            <RideSos rideId={ride._id} />
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default TripShareModal;
