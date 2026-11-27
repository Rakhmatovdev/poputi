import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, Check, X } from 'lucide-react';
import { triggerHaptic } from '../../hooks/useHaptic';

interface CancelRideModalProps {
  isOpen: boolean;
  isLoading?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

const CANCELLATION_REASONS = [
  "Boshqa mashina / haydovchi topdim",
  "Kutish vaqti juda uzoq bo'lib ketdi",
  "Taklif qilingan narx ma'qul kelmadi",
  "Rejalarim o'zgarib qoldi",
  "Xatolik bilan buyurtma berdim",
  "Boshqa sabab",
];

export const CancelRideModal: React.FC<CancelRideModalProps> = ({
  isOpen,
  isLoading = false,
  onClose,
  onConfirm,
}) => {
  const [selectedReason, setSelectedReason] = useState(CANCELLATION_REASONS[0]);
  const [customReason, setCustomReason] = useState('');

  if (!isOpen) return null;

  const handleSelectReason = (reason: string) => {
    triggerHaptic(10);
    setSelectedReason(reason);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic([20, 40]);
    const finalReason =
      selectedReason === 'Boshqa sabab'
        ? customReason.trim() || 'Boshqa sabab'
        : selectedReason;
    onConfirm(finalReason);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0"
        />

        <motion.div
          initial={{ opacity: 0, y: 100 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 100 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-full max-w-md bg-[var(--surface-1)] border-t sm:border border-[var(--border)] rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 space-y-4 z-10 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold shrink-0">
                <AlertCircle size={22} />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  Buyurtmani bekor qilish
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Iltimos, bekor qilish sababini tanlang
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Reason list */}
            <div className="space-y-2">
              {CANCELLATION_REASONS.map((reason) => {
                const isSelected = selectedReason === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => handleSelectReason(reason)}
                    className={`w-full text-left px-3.5 py-3 rounded-2xl text-xs font-semibold border flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                        : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/30'
                    }`}
                  >
                    <span>{reason}</span>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                        isSelected
                          ? 'bg-rose-500 border-rose-500 text-white'
                          : 'border-[var(--border)] bg-[var(--surface-1)]'
                      }`}
                    >
                      {isSelected && <Check size={12} strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom reason input if selected */}
            {selectedReason === 'Boshqa sabab' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="pt-1"
              >
                <textarea
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Sababni batafsil yozishingiz mumkin..."
                  rows={2}
                  className="w-full p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-rose-500/50 resize-none"
                />
              </motion.div>
            )}

            {/* Buttons */}
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="flex-1 py-3 rounded-xl border border-[var(--border)] text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--surface-2)] transition-colors"
              >
                Orqaga
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  'Bekor qilish'
                )}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CancelRideModal;
