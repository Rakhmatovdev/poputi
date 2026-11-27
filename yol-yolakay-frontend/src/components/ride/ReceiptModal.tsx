import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, Share2, Copy, Receipt } from 'lucide-react';
import { useToast } from '../common/useToast';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  ride: any;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ isOpen, onClose, ride }) => {
  const { showToast } = useToast();

  if (!ride) return null;

  const driverName = ride?.acceptedOffer?.driver
    ? `${ride.acceptedOffer.driver.firstName || ''} ${ride.acceptedOffer.driver.lastName || ''}`.trim()
    : 'Haydovchi';

  const receiptText = `🧾 Yo'l-Yo'lakay Safar Cheki (#${ride._id.slice(-6).toUpperCase()}):
📍 Dan: ${ride.startPoint?.address}
🏁 Gacha: ${ride.endPoint?.address}
👨‍✈️ Haydovchi: ${driverName}
📅 Sana: ${new Date(ride.createdAt).toLocaleDateString('uz-UZ')} ${new Date(ride.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
💰 Summa: ${(ride.cashPayment?.amount ?? ride.acceptedOffer?.offeredPrice ?? ride.proposedPrice)?.toLocaleString()} so'm
✅ Status: Bajarildi`;

  const handleCopy = () => {
    navigator.clipboard.writeText(receiptText);
    showToast("Chek nusxalandi!", 'success');
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Safar Cheki", text: receiptText });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full max-w-sm bg-[var(--surface-1)] border border-[var(--border)] rounded-3xl shadow-2xl overflow-hidden"
          >
            {/* Top receipt header */}
            <div className="p-5 bg-gradient-to-br from-amber-500/15 via-[var(--surface-1)] to-[var(--surface-1)] border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                  <Receipt size={20} />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-[var(--text-primary)]">Safar Cheki</h3>
                  <p className="text-[10px] font-mono text-[var(--text-secondary)]">#{ride._id.slice(-8).toUpperCase()}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-[var(--surface-2)] text-[var(--text-secondary)] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Receipt Content */}
            <div className="p-5 space-y-4 text-xs">
              {/* Status Badge */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={16} /> Bajarilgan safar
                </span>
                <span className="text-[10px] font-normal uppercase tracking-wider">To'langan</span>
              </div>

              {/* Route */}
              <div className="space-y-2.5 p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)]">
                <div className="flex items-start gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 mt-1 shrink-0" />
                  <div>
                    <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase">Qayerdan</p>
                    <p className="font-semibold text-[var(--text-primary)]">{ride.startPoint.address}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-2 h-2 rounded-full bg-rose-400 mt-1 shrink-0" />
                  <div>
                    <p className="text-[9px] font-bold text-[var(--text-secondary)] uppercase">Qayerga</p>
                    <p className="font-semibold text-[var(--text-primary)]">{ride.endPoint.address}</p>
                  </div>
                </div>
              </div>

              {/* Meta details */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                  <p className="text-[9px] text-[var(--text-secondary)] uppercase font-bold">Haydovchi</p>
                  <p className="font-bold text-[var(--text-primary)] truncate mt-0.5">{driverName}</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
                  <p className="text-[9px] text-[var(--text-secondary)] uppercase font-bold">Yo'lovchilar</p>
                  <p className="font-bold text-[var(--text-primary)] mt-0.5">{ride.passengerCount} kishi</p>
                </div>
              </div>

              {/* Total price */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-[var(--accent)]/10 border border-[var(--accent)]/30">
                <span className="font-bold text-[var(--text-primary)]">Jami to'lov:</span>
                <span className="text-lg font-black text-[var(--accent)]">{(ride.cashPayment?.amount ?? ride.acceptedOffer?.offeredPrice ?? ride.proposedPrice)?.toLocaleString()} so'm</span>
              </div>

              {/* Share / Copy buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex-1 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] font-bold text-xs flex items-center justify-center gap-1.5 text-[var(--text-primary)] hover:bg-[var(--surface-1)] transition-colors"
                >
                  <Copy size={14} /> Nusxalash
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex-1 py-2.5 rounded-xl bg-[var(--accent)] text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all shadow-md shadow-amber-500/20"
                >
                  <Share2 size={14} /> Ulashish
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ReceiptModal;
