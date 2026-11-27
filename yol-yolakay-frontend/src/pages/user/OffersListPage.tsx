import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Navigation, X, Share2, Calculator } from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import { offerApi } from '../../api/offerApi';
import { rideDetailQuery, rideKeys, rideOffersQuery } from '../../api/rideQueries';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../components/common/useToast';
import CashPaymentStatus from '../../components/ride/CashPaymentStatus';
import OfferCard from '../../components/ride/OfferCard';
import Loader from '../../components/common/Loader';
import ChatModal from '../../components/common/ChatModal';
import LiveTrackingModal from '../../components/ride/LiveTrackingModal';
import FareSplitterModal from '../../components/ride/FareSplitterModal';
import CancelRideModal from '../../components/ride/CancelRideModal';
import type { User } from '../../types';

import useSoundNotification from '../../hooks/useSoundNotification';

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

const OffersListPage: React.FC = () => {
  const { t } = useTranslation();
  const { rideId } = useParams<{ rideId: string }>();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { playNewOfferSound, playAcceptedSound } = useSoundNotification();

  const [chatRecipient, setChatRecipient] = useState<Partial<User> | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const isChatOpen = searchParams.get('chat') === '1';
  function setIsChatOpen(open: boolean) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (open) next.set('chat', '1');
      else next.delete('chat');
      return next;
    }, { replace: true });
  }
  const [isTrackingOpen, setIsTrackingOpen] = useState(false);
  const [isSplitterOpen, setIsSplitterOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

  const { data: activeRide, isLoading } = useQuery(rideDetailQuery(rideId ?? ''));
  const offersQuery = useQuery(rideOffersQuery(rideId ?? ''));

  useEffect(() => {
    if (!socket || !rideId) return;
    const handleNewOffer = (event: { rideId: string }) => {
      if (event.rideId === rideId) playNewOfferSound();
    };
    const handleRideCompleted = (event: { rideId: string }) => {
      if (event.rideId === rideId) showToast('Safar yakunlandi!', 'success');
    };

    socket.on('offer:new', handleNewOffer);
    socket.on('ride:completed', handleRideCompleted);
    return () => {
      socket.off('offer:new', handleNewOffer);
      socket.off('ride:completed', handleRideCompleted);
    };
  }, [socket, rideId, playNewOfferSound, showToast]);

  const acceptOfferMutation = useMutation({
    mutationFn: offerApi.acceptOffer,
    onSuccess: () => {
      playAcceptedSound();
      queryClient.invalidateQueries({ queryKey: rideKeys.detail(rideId!) });
      queryClient.invalidateQueries({ queryKey: rideKeys.offers(rideId!) });
      queryClient.invalidateQueries({ queryKey: rideKeys.active });
      showToast('Taklif qabul qilindi! Haydovchingiz yo\'lda.', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Taklif qabul qilinmadi'), 'error'),
  });

  const rejectOfferMutation = useMutation({
    mutationFn: offerApi.rejectOffer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rideKeys.offers(rideId!) });
      showToast('Taklif rad etildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Taklif rad etilmadi'), 'error'),
  });

  const cancelRideMutation = useMutation({
    mutationFn: (reason?: string) => rideApi.cancelRide(rideId!, reason),
    onSuccess: () => {
      queryClient.setQueryData(rideKeys.active, { ride: null });
      void queryClient.invalidateQueries({ queryKey: rideKeys.history });
      setIsCancelModalOpen(false);
      queryClient.invalidateQueries({ queryKey: rideKeys.active });
      showToast('Buyurtma bekor qilindi', 'success');
      navigate('/home');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Buyurtma bekor qilinmadi'), 'error'),
  });

  if (isLoading) return <Loader />;
  if (!activeRide) return <p role="alert" className="p-4">{t('errors.network')}</p>;

  const sortedOffers = [...(offersQuery.data ?? [])].sort(
    (first, second) =>
      first.offeredPrice - second.offeredPrice ||
      new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
  );

  const handleCancelRide = () => {
    setIsCancelModalOpen(true);
  };

  const handleShareRide = async () => {
    if (!activeRide) return;
    const shareText = `🚖 Yo'l-Yo'lakay Safarim:\n📍 Dan: ${activeRide.startPoint?.address}\n🏁 Gacha: ${activeRide.endPoint?.address}\n💰 Narxi: ${(activeRide.acceptedOffer?.offeredPrice ?? activeRide.proposedPrice)?.toLocaleString()} so'm`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Yo'l-Yo'lakay Safar", text: shareText, url: window.location.href });
      } catch {
        // User cancelled share
      }
    } else {
      navigator.clipboard.writeText(shareText);
      showToast("Safar ma'lumotlari nusxalandi!", 'success');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      {/* Premium Route Header */}
      <div className="px-4 pt-4 pb-2">
        <div className="relative p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] overflow-hidden">
          {/* Subtle gradient accent */}
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-400 via-[var(--accent)] to-rose-400" />
          
          {/* 4-Step Live Progress Stepper */}
          <div className="mb-4 pb-3 border-b border-[var(--border)]">
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute left-6 right-6 top-3.5 h-0.5 bg-[var(--border)] -z-0" />
              {[
                { key: 'pending', label: 'Qidiruv', step: 1 },
                { key: 'offered', label: 'Takliflar', step: 2 },
                { key: 'accepted', label: "Yo'lda", step: 3 },
                { key: 'completed', label: 'Yakunlandi', step: 4 },
              ].map((s) => {
                const currentStatus = activeRide?.status || 'pending';
                const statusOrder: Record<string, number> = { pending: 1, offered: 2, accepted: 3, in_progress: 3, completed: 4, cancelled: 0 };
                const activeStep = statusOrder[currentStatus] || 1;
                const isPassed = s.step <= activeStep;
                const isCurrent = s.step === activeStep;

                return (
                  <div key={s.key} className="flex flex-col items-center gap-1 z-10">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
                        isPassed
                          ? 'bg-[var(--accent)] text-white shadow-md shadow-amber-500/20'
                          : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border border-[var(--border)]'
                      } ${isCurrent ? 'ring-4 ring-[var(--accent)]/20 scale-110' : ''}`}
                    >
                      {s.step}
                    </div>
                    <span className={`text-[10px] font-bold ${isPassed ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Route visual */}
          <div className="flex gap-3">
            <div className="flex flex-col items-center gap-1 pt-1">
              <div className="w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-emerald-400/20" />
              <div className="flex-1 w-px bg-gradient-to-b from-emerald-400/50 to-rose-400/50 my-0.5" style={{ minHeight: 20 }} />
              <div className="w-3 h-3 rounded-full bg-rose-400 ring-2 ring-rose-400/20" />
            </div>
            <div className="flex-1 min-w-0 space-y-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase text-[var(--text-secondary)] tracking-wider mb-0.5">Qayerdan</p>
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{activeRide?.startPoint?.address}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[var(--text-secondary)] tracking-wider mb-0.5">Qayerga</p>
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">{activeRide?.endPoint?.address}</p>
              </div>
            </div>
            <div className="flex flex-col items-end justify-between shrink-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse-dot" />
                <span className="text-[10px] font-bold text-amber-400">
                  {activeRide?.status === 'pending' ? 'Haydovchi kutilmoqda' : 
                   activeRide?.status === 'offered' ? 'Takliflar bor' :
                   activeRide?.status === 'accepted' ? 'Qabul qilindi' : activeRide?.status}
                </span>
              </div>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 mt-1">
                ⏱ ~35-45 daqiqa
              </span>
              <div className="text-right mt-1">
                <p className="text-[10px] text-[var(--text-secondary)]">Narx</p>
                <p className="text-base font-black text-[var(--accent)]">{(activeRide.acceptedOffer?.offeredPrice ?? activeRide.proposedPrice)?.toLocaleString()}</p>
                <p className="text-[9px] text-[var(--text-secondary)]">so'm</p>
              </div>
            </div>
          </div>

          {/* Action buttons row */}
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={handleShareRide}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Share2 size={13} />
              Ulashish
            </button>
            <button
              type="button"
              onClick={() => setIsSplitterOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Calculator size={13} />
              Bo'lish
            </button>
            <div className="flex-1" />
            <button
              type="button"
              onClick={handleCancelRide}
              disabled={cancelRideMutation.isPending || activeRide?.status === 'accepted'}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-400 hover:bg-rose-500/15 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <X size={13} />
              Bekor
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-display font-bold text-lg mb-4 flex items-center justify-between">
          <span>{t('offers.title')}</span>
          <span className="text-xs bg-[var(--accent)] text-[var(--text-primary)] px-2 py-0.5 rounded-full font-bold">
            {sortedOffers.length}
          </span>
        </h3>

        <div className="space-y-4">
          <AnimatePresence>
            {offersQuery.isError ? (
              <button type="button" className="min-h-12 rounded-xl border border-[var(--border)] p-3"
                onClick={() => void offersQuery.refetch()}>{t('ridesUx.retry')}</button>
            ) : offersQuery.isPending ? (
              <p role="status" className="p-4">{t('common.loading')}</p>
            ) : sortedOffers.length === 0 ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center py-12 px-6 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl"
              >
                <div className="text-4xl mb-3 animate-pulse-dot">...</div>
                <p className="text-sm text-[var(--text-secondary)] font-medium">{t('offers.empty')}</p>
              </motion.div>
            ) : (
              sortedOffers.map((offer, index) => (
                <motion.div
                  key={offer._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <OfferCard
                    offer={offer}
                    isCheapest={index === 0}
                    isLoading={acceptOfferMutation.isPending || rejectOfferMutation.isPending}
                    onAccept={() => acceptOfferMutation.mutate(offer._id)}
                    onReject={() => rejectOfferMutation.mutate(offer._id)}
                    onOpenChat={() => {
                      setChatRecipient(offer.driver);
                      setIsChatOpen(true);
                    }}
                  />
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>

      {activeRide.status === 'completed' && (
        <CashPaymentStatus rideId={activeRide._id} payment={activeRide.cashPayment} />
      )}

      {/* Live tracking button if ride is accepted/in_progress */}
      {(activeRide.status === 'accepted' || activeRide.status === 'in_progress') && (
        <div className="fixed bottom-20 left-4 right-4 max-w-md mx-auto z-30">
          <button
            type="button"
            onClick={() => setIsTrackingOpen(true)}
            className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xl flex items-center justify-between transition-all"
          >
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-white animate-ping" />
              <span>Haydovchini jonli kuzatish</span>
            </div>
            <Navigation size={18} />
          </button>
        </div>
      )}

      {/* Modals */}
      {isChatOpen && rideId && activeRide?.acceptedOffer?.driver && (
        <ChatModal
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          rideId={rideId}
          recipientUser={chatRecipient || activeRide.acceptedOffer?.driver}
        />
      )}

      {isTrackingOpen && activeRide && (
        <LiveTrackingModal
          isOpen={isTrackingOpen}
          onClose={() => setIsTrackingOpen(false)}
          ride={activeRide}
          onOpenChat={() => {
            setChatRecipient(activeRide.acceptedOffer?.driver || null);
            setIsChatOpen(true);
          }}
        />
      )}

      {isSplitterOpen && activeRide && (
        <FareSplitterModal
          isOpen={isSplitterOpen}
          onClose={() => setIsSplitterOpen(false)}
          defaultPrice={activeRide.acceptedOffer?.offeredPrice ?? activeRide.proposedPrice}
          defaultPassengers={activeRide.passengerCount}
        />
      )}

      {isCancelModalOpen && (
        <CancelRideModal
          isOpen={isCancelModalOpen}
          isLoading={cancelRideMutation.isPending}
          onClose={() => setIsCancelModalOpen(false)}
          onConfirm={(reason) => cancelRideMutation.mutate(reason)}
        />
      )}
    </div>
  );
};

export default OffersListPage;
