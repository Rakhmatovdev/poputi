import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Button from '../../components/common/Button';
import RouteLegs from '../../components/ride/RouteLegs';
import { Car, Navigation, Share2, Calculator, MessageSquare, Users, Star, Receipt, ShieldBan, AlertTriangle } from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import { offerApi } from '../../api/offerApi';
import { authApi } from '../../api/authApi';
import { rideDetailQuery, rideKeys, rideOffersQuery } from '../../api/rideQueries';
import { useAuthStore } from '../../store/authStore';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../components/common/useToast';
import { useConfirm } from '../../components/common/useConfirm';
import CashPaymentStatus from '../../components/ride/CashPaymentStatus';
import OfferCard from '../../components/ride/OfferCard';
import WaitingTimer from '../../components/ride/WaitingTimer';
import ExternalNavButtons from '../../components/map/ExternalNavButtons';
import { InlineLoader } from '../../components/common/Loader';
import SkeletonCard from '../../components/common/SkeletonCard';
import ChatModal from '../../components/common/ChatModal';
import LiveTrackingModal from '../../components/ride/LiveTrackingModal';
import FareSplitterModal from '../../components/ride/FareSplitterModal';
import CancelRideModal from '../../components/ride/CancelRideModal';
import ReviewModal from '../../components/ride/ReviewModal';
import ReceiptModal from '../../components/ride/ReceiptModal';
import { calculateDistanceKm, estimateDriveDuration } from '../../utils/distance';

import useSoundNotification from '../../hooks/useSoundNotification';

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

const OffersListPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { rideId } = useParams<{ rideId: string }>();
  const navigate = useNavigate();
  const { socket } = useSocket();
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { playNewOfferSound, playAcceptedSound } = useSoundNotification();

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
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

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

  const counterOfferMutation = useMutation({
    mutationFn: ({ offerId, offeredPrice, message }: { offerId: string; offeredPrice: number; message?: string }) =>
      offerApi.counterOffer(offerId, offeredPrice, message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rideKeys.offers(rideId!) });
      showToast('Qarshi narx haydovchiga yuborildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Qarshi narx yuborilmadi'), 'error'),
  });

  const blockDriverMutation = useMutation({
    mutationFn: authApi.blockPeer,
    onSuccess: () => {
      showToast("Haydovchi qora ro'yxatga qo'shildi", 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Bloklash bajarilmadi'), 'error'),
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

  if (isLoading) return <InlineLoader className="min-h-[50vh]" label={t('common.loading')} />;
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
    const shareToken = activeRide.shareToken;
    const shareUrl = shareToken ? `${window.location.origin}/track/${shareToken}` : window.location.href;
    const shareText = `🚖 Yo'l-Yo'lakay Safarim:\n📍 Dan: ${activeRide.startPoint?.address}\n🏁 Gacha: ${activeRide.endPoint?.address}\n💰 Narxi: ${(activeRide.acceptedOffer?.offeredPrice ?? activeRide.proposedPrice)?.toLocaleString()} so'm\n🔗 Jonli kuzatish: ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Yo'l-Yo'lakay Jonli Safar", text: shareText, url: shareUrl });
      } catch {
        // User cancelled share
      }
    } else {
      navigator.clipboard.writeText(shareText);
      showToast("Jonli kuzatish havolasi nusxalandi!", 'success');
    }
  };

  const canTrack = activeRide.status === 'accepted' || activeRide.status === 'in_progress';
  const canCancel = ['pending', 'offered', 'accepted', 'in_progress'].includes(activeRide.status);
  const driver = activeRide.acceptedOffer?.driver;
  const fare = (activeRide.acceptedOffer?.offeredPrice ?? activeRide.proposedPrice).toLocaleString(i18n.language);

  const startCoords = activeRide.startPoint?.location?.coordinates;
  const endCoords = activeRide.endPoint?.location?.coordinates;
  const routeDistanceKm =
    Array.isArray(startCoords) && Array.isArray(endCoords) && startCoords.length === 2 && endCoords.length === 2
      ? calculateDistanceKm({ lat: startCoords[1], lng: startCoords[0] }, { lat: endCoords[1], lng: endCoords[0] })
      : null;
  const routeDuration = routeDistanceKm ? estimateDriveDuration(routeDistanceKm) : null;

  return (
    <div className="journey-workspace">
      <header className="journey-heading"><h1>{t('journey.rideTitle')}</h1></header>

      <div className="journey-trip-grid">
        <div className="journey-trip-summary">
          <section className="journey-card journey-ride-summary">
            <header className="journey-card-head">
              <h2>{t('ridePlanner.route')}</h2>
              <span className="journey-status">{t('ridesUx.status.' + activeRide.status)}</span>
            </header>
            <RouteLegs start={activeRide.startPoint.address} end={activeRide.endPoint.address} />
            {(activeRide.rideType === 'parcel' || activeRide.scheduledAt) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activeRide.rideType === 'parcel' && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30 font-bold">
                    📦 Pochta{activeRide.parcelDetails?.description ? `: ${activeRide.parcelDetails.description}` : ''}
                    {activeRide.parcelDetails?.weightKg ? ` (${activeRide.parcelDetails.weightKg} kg)` : ''}
                  </span>
                )}
                {activeRide.scheduledAt && (
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)] font-semibold">
                    📅 {new Date(activeRide.scheduledAt).toLocaleString('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
            )}
            {routeDistanceKm !== null && routeDuration && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-semibold">
                  📍 {routeDistanceKm} km
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-semibold">
                  ⏱ {routeDuration}
                </span>
              </div>
            )}
            <div className="journey-ride-foot">
              <strong>{t('ridesUx.fare', { fare })}</strong>
              <span className="journey-status"><Users size={16} aria-hidden="true" />{t('ridesUx.party', { count: activeRide.passengerCount })}</span>
            </div>
            {canTrack && (
              <>
                {activeRide.status === 'accepted' && activeRide.arrivedAt && (
                  <WaitingTimer arrivedAt={activeRide.arrivedAt} />
                )}
                {Array.isArray(endCoords) && endCoords.length === 2 && (
                  <ExternalNavButtons lat={endCoords[1]} lng={endCoords[0]} label={activeRide.endPoint.address} />
                )}
                <div className="journey-action-row">
                  <Button type="button" className="journey-primary" onClick={() => setIsTrackingOpen(true)}
                    leftIcon={<Navigation size={18} aria-hidden="true" />}>{t('journey.track')}</Button>
                  {driver && (
                    <Button type="button" variant="secondary" leftIcon={<MessageSquare size={18} aria-hidden="true" />}
                      onClick={() => setIsChatOpen(true)}>{t('pilot.chat')}</Button>
                  )}
                </div>
                {user?.emergencyContacts && user.emergencyContacts.length > 0 && activeRide.shareToken && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-amber-500">
                      <AlertTriangle size={14} />
                      Ishonchli kontaktlarga ulashish ({user.emergencyContacts.length})
                    </span>
                    <a
                      href={`sms:${user.emergencyContacts[0].phoneNumber}?body=${encodeURIComponent(
                        `Safarimni kuzating: ${window.location.origin}/track/${activeRide.shareToken}`
                      )}`}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-bold text-[11px]"
                    >
                      SMS yuborish
                    </a>
                  </div>
                )}
              </>
            )}
            <div className="journey-action-row">
              <Button type="button" variant="secondary" onClick={handleShareRide} leftIcon={<Share2 size={16} aria-hidden="true" />}>
                {t('journey.share')}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setIsSplitterOpen(true)}
                leftIcon={<Calculator size={16} aria-hidden="true" />}>{t('journey.split')}</Button>
              {driver?._id && (
                <Button
                  type="button"
                  variant="ghost"
                  leftIcon={<ShieldBan size={15} />}
                  onClick={async () => {
                    const ok = await confirm({
                      title: 'Haydovchini bloklash',
                      message: "Ushbu haydovchini qora ro'yxatga qo'shsangiz, kelajakda buyurtmalaringizda ko'rinmaydi.",
                      confirmLabel: 'Bloklash',
                      variant: 'danger',
                    });
                    if (ok) blockDriverMutation.mutate(driver._id);
                  }}
                >
                  Bloklash
                </Button>
              )}
              {canCancel && (
                <Button type="button" variant="ghost" onClick={handleCancelRide} disabled={cancelRideMutation.isPending}>
                  {t('common.cancel')}
                </Button>
              )}
            </div>
          </section>

          {activeRide.status === 'completed' && (
            <div className="space-y-3">
              <CashPaymentStatus rideId={activeRide._id} payment={activeRide.cashPayment} />
              <div className="flex flex-wrap gap-2">
                {!activeRide.isReviewed && (
                  <Button
                    type="button"
                    variant="primary"
                    className="flex-1"
                    onClick={() => setIsReviewOpen(true)}
                    leftIcon={<Star size={16} />}
                  >
                    {t('ridesUx.review')}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setIsReceiptOpen(true)}
                  leftIcon={<Receipt size={16} />}
                >
                  {t('ridesUx.receipt')}
                </Button>
              </div>
            </div>
          )}
        </div>

        <section className="journey-offers" aria-labelledby="ride-offers-title">
          <header className="journey-card-head">
            <h2 id="ride-offers-title">{t('offers.title')}</h2>
            {offersQuery.isSuccess && <span className="journey-status">{sortedOffers.length}</span>}
          </header>
          {offersQuery.isError ? (
            <div className="journey-card journey-empty" role="alert">
              <p>{t('ridesUx.loadError')}</p>
              <Button type="button" variant="secondary" onClick={() => void offersQuery.refetch()}>{t('ridesUx.retry')}</Button>
            </div>
          ) : offersQuery.isPending ? (
            <SkeletonCard variant="offer" count={2} />
          ) : sortedOffers.length === 0 ? (
            <div className="journey-card journey-empty">
              <Car size={28} aria-hidden="true" />
              <h3>{t('offers.empty')}</h3>
            </div>
          ) : (
            <div className="journey-offer-list">
              {sortedOffers.map((offer, index) => (
                <OfferCard key={offer._id} offer={offer} isCheapest={index === 0}
                  rideAmenities={activeRide.amenities}
                  isLoading={acceptOfferMutation.isPending || rejectOfferMutation.isPending || counterOfferMutation.isPending}
                  onAccept={() => acceptOfferMutation.mutate(offer._id)}
                  onReject={() => rejectOfferMutation.mutate(offer._id)}
                  onCounterOffer={(offeredPrice, message) =>
                    counterOfferMutation.mutate({ offerId: offer._id, offeredPrice, message })
                  }
                  onOpenChat={driver && offer.driver?._id === driver._id ? () => setIsChatOpen(true) : undefined}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      {isChatOpen && rideId && driver && (
        <ChatModal
          key={rideId}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          rideId={rideId}
          recipientUser={driver}
        />
      )}

      {isTrackingOpen && activeRide && (
        <LiveTrackingModal
          isOpen={isTrackingOpen}
          onClose={() => setIsTrackingOpen(false)}
          ride={activeRide}
          onOpenChat={() => {
            setIsTrackingOpen(false);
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

      {isReviewOpen && activeRide && (
        <ReviewModal
          isOpen={isReviewOpen}
          onClose={() => setIsReviewOpen(false)}
          rideId={activeRide._id}
          driverName={[driver?.firstName, driver?.lastName].filter(Boolean).join(' ') || t('ridesUx.driver')}
        />
      )}

      {isReceiptOpen && activeRide && (
        <ReceiptModal
          isOpen={isReceiptOpen}
          onClose={() => setIsReceiptOpen(false)}
          ride={activeRide}
        />
      )}
    </div>
  );
};

export default OffersListPage;
