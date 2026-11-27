import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calculator, X, Users, DollarSign, Luggage, Copy } from 'lucide-react';
import { useToast } from '../common/useToast';

interface FareSplitterModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPrice?: number;
  defaultPassengers?: number;
}

export const FareSplitterModal: React.FC<FareSplitterModalProps> = ({
  isOpen,
  onClose,
  defaultPrice = 60000,
  defaultPassengers = 2,
}) => {
  const { showToast } = useToast();
  const [totalPrice, setTotalPrice] = useState(defaultPrice);
  const [passengerCount, setPassengerCount] = useState(defaultPassengers);
  const [baggageFee, setBaggageFee] = useState(0);

  const perPersonPrice = Math.round((totalPrice + baggageFee) / Math.max(1, passengerCount));

  const handleCopySummary = () => {
    const text = `🚖 Yo'l-Yo'lakay Safar Hisob-Kitobi:\nJami summa: ${totalPrice.toLocaleString()} so'm\nYo'lovchilar: ${passengerCount} kishi\nYuk haqi: ${baggageFee.toLocaleString()} so'm\n👉 Har bir kishidan: ${perPersonPrice.toLocaleString()} so'm`;
    navigator.clipboard.writeText(text);
    showToast("Hisob-kitob nusxalandi!", 'success');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40 }}
            className="w-full max-w-sm bg-[var(--surface-1)] border border-[var(--border)] rounded-3xl shadow-2xl p-5 space-y-4"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] flex items-center justify-center font-bold">
                  <Calculator size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Yo'l Haqini Bo'lish</h3>
                  <p className="text-[10px] text-[var(--text-secondary)]">Kishi boshiga hisob kalkulyatori</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Total Fare Input */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                <DollarSign size={14} className="text-emerald-400" />
                <span>Jami safar narxi (so'm)</span>
              </label>
              <input
                type="number"
                step="5000"
                value={totalPrice}
                onChange={(e) => setTotalPrice(Number(e.target.value))}
                className="w-full input-base text-sm py-2 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] font-bold"
              />
            </div>

            {/* Passengers & Baggage grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                  <Users size={14} className="text-blue-400" />
                  <span>Yo'lovchilar</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={passengerCount}
                  onChange={(e) => setPassengerCount(Math.max(1, Number(e.target.value)))}
                  className="w-full input-base text-sm py-2 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                  <Luggage size={14} className="text-amber-400" />
                  <span>Yuk haqi (ixtiyoriy)</span>
                </label>
                <input
                  type="number"
                  step="5000"
                  value={baggageFee}
                  onChange={(e) => setBaggageFee(Number(e.target.value))}
                  className="w-full input-base text-sm py-2 px-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] font-bold"
                />
              </div>
            </div>

            {/* Calculated Result Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-teal-500/5 border border-emerald-500/20 text-center space-y-1">
              <p className="text-[11px] text-[var(--text-secondary)] uppercase font-semibold">Bir kishi to'laydigan summa</p>
              <p className="text-2xl font-black text-emerald-400">{perPersonPrice.toLocaleString()} so'm</p>
            </div>

            <button
              type="button"
              onClick={handleCopySummary}
              className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-[var(--text-primary)] font-bold text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-all"
            >
              <Copy size={15} />
              <span>Nusxalash va Ulashish</span>
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FareSplitterModal;
