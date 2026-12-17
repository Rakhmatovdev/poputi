import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, X } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { rideApi } from '../../api/rideApi';
import { rideKeys } from '../../api/rideQueries';
import { useToast } from '../common/useToast';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  rideId: string;
  driverName: string;
}

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

const QUICK_TAGS = ['Toza mashina', 'Xushmuomala', 'Vaqtida keldi', 'Xavfsiz haydash'];

const ReviewModal: React.FC<ReviewModalProps> = ({ isOpen, onClose, rideId, driverName }) => {
  const [hoveredStar, setHoveredStar] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [comment, setComment] = useState('');
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const reviewMutation = useMutation({
    mutationFn: ({ rating, text }: { rating: number; text: string }) =>
      rideApi.reviewRide(rideId, rating, text.trim() || undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rideKeys.history });
      queryClient.invalidateQueries({ queryKey: rideKeys.detail(rideId) });
      queryClient.invalidateQueries({ queryKey: rideKeys.active });
      showToast('Baholash saqlandi! Rahmat!', 'success');
      onClose();
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Baholash saqlanmadi'), 'error'),
  });

  const LABELS = ['', "Yomon", "Qoniqarli", "Yaxshi", "Juda yaxshi", "A'lo!"];

  const handleSubmit = () => {
    if (selectedRating === 0) {
      showToast('Iltimos, yulduz tanlang', 'error');
      return;
    }
    reviewMutation.mutate({ rating: selectedRating, text: comment });
  };

  const appendTag = (tag: string) => {
    setComment((prev) => {
      if (prev.includes(tag)) return prev;
      return prev ? `${prev}, ${tag}` : tag;
    });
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
            className="w-full max-w-sm bg-[var(--surface-1)] border border-[var(--border)] rounded-3xl shadow-2xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">Haydovchini baholang</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{driverName}</p>
              </div>
              {/* Quick feedback tags & optional comment */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5 justify-center">
                {QUICK_TAGS.map((tag) => {
                  const active = comment.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => appendTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]'
                          : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                maxLength={400}
                placeholder="Safar haqida qisqa izoh (ixtiyoriy)..."
                className="w-full p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)] resize-none"
              />
            </div>

            <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl hover:bg-[var(--surface-2)] text-[var(--text-secondary)] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Stars */}
            <div className="flex justify-center gap-3 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <motion.button
                  key={star}
                  type="button"
                  aria-label={`${star} / 5`}
                  aria-pressed={selectedRating === star}
                  whileHover={{ scale: 1.2 }}
                  whileTap={{ scale: 0.9 }}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(0)}
                  onClick={() => setSelectedRating(star)}
                  className="transition-transform"
                >
                  <Star
                    size={36}
                    className={`transition-colors ${
                      star <= (hoveredStar || selectedRating)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-[var(--border)]'
                    }`}
                  />
                </motion.button>
              ))}
            </div>

            {/* Label */}
            <div className="text-center h-5">
              {(hoveredStar || selectedRating) > 0 && (
                <motion.span
                  key={hoveredStar || selectedRating}
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-sm font-bold text-amber-400"
                >
                  {LABELS[hoveredStar || selectedRating]}
                </motion.span>
              )}
            </div>

            {/* Quick feedback tags & optional comment */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5 justify-center">
                {QUICK_TAGS.map((tag) => {
                  const active = comment.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => appendTag(tag)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]'
                          : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                maxLength={400}
                placeholder="Safar haqida qisqa izoh (ixtiyoriy)..."
                className="w-full p-3 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)] resize-none"
              />
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={selectedRating === 0 || reviewMutation.isPending}
              className="w-full py-3.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm transition-all hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {reviewMutation.isPending ? 'Saqlanmoqda...' : 'Baholashni yuborish'}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ReviewModal;
