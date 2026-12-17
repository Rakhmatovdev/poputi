import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { DriverActions } from '../../layouts/DriverLayout';
import { ArrowRight, Filter, Search, Car, Users, Route, CheckCircle, MapPin, AlertTriangle, HandCoins, ShieldBan } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { rideApi } from '../../api/rideApi';
import { driverApi } from '../../api/driverApi';
import { offerApi } from '../../api/offerApi';
import { authApi } from '../../api/authApi';
import { useAuthStore } from '../../store/authStore';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../components/common/useToast';
import { useConfirm } from '../../components/common/useConfirm';
import ChatModal from '../../components/common/ChatModal';
import RideSos from '../../components/ride/RideSos';
import WaitingTimer from '../../components/ride/WaitingTimer';
import ExternalNavButtons from '../../components/map/ExternalNavButtons';
import Button from '../../components/common/Button';
import RouteLegs from '../../components/ride/RouteLegs';
import SkeletonCard from '../../components/common/SkeletonCard';
import { UZBEKISTAN_CITIES } from '../../constants/cities';
import { useWakeLock } from '../../hooks/useWakeLock';

import useSoundNotification from '../../hooks/useSoundNotification';

const DriverHomePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { toggleAvailability, availabilityPending } = useOutletContext<DriverActions>();
  const [searchParams, setSearchParams] = useSearchParams();
  const chatRideId = searchParams.get('chat');
  const selectedRideId = searchParams.get('ride');
  const { socket, isConnected } = useSocket();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { playNewOfferSound } = useSoundNotification();

  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterCity, setFilterCity] = useState<string>('');
  const activeRideIdRef = useRef<string | null>(null);

  const chatRide = useQuery({
    queryKey: ['driverChatRide', chatRideId],
    queryFn: () => rideApi.getDriverRide(chatRideId!),
    enabled: Boolean(chatRideId),
  });
  const chatPassenger = chatRide.data && 'passenger' in chatRide.data ? chatRide.data.passenger : null;

  useEffect(() => {
    if (!socket) return;
    const refreshOffers = () => queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] });
    socket.on('offer:accepted', refreshOffers);
    socket.on('connect', refreshOffers);
    return () => {
      socket.off('offer:accepted', refreshOffers);
      socket.off('connect', refreshOffers);
    };
  }, [socket, queryClient]);

  // Socket listener for new rides & GPS broadcasting
  useEffect(() => {
    if (socket && user?.isOnline) {
      const joinDriverPool = () => {
        socket.emit('driver:online');
        void queryClient.invalidateQueries({ queryKey: ['activeRequests'] });
      };
      if (socket.connected) joinDriverPool();
      socket.on('connect', joinDriverPool);
      const handleNewRide = () => {
        playNewOfferSound();
        queryClient.invalidateQueries({ queryKey: ['activeRequests'] });
      };

      socket.on('ride:new', handleNewRide);

      // Use watchPosition with distance threshold instead of polling (saves battery)
      let lastLat: number | null = null;
      let lastLng: number | null = null;
      const MIN_DISTANCE_M = 20; // Only emit if moved >20 meters

      const watchId = 'geolocation' in navigator
        ? navigator.geolocation.watchPosition(
            (pos) => {
              const { latitude, longitude } = pos.coords;
              if (lastLat !== null && lastLng !== null) {
                const dLat = Math.abs(latitude - lastLat);
                const dLng = Math.abs(longitude - lastLng);
                const movedMeters = Math.sqrt(dLat ** 2 + dLng ** 2) * 111000;
                if (movedMeters < MIN_DISTANCE_M) return;
              }
              lastLat = latitude;
              lastLng = longitude;
              socket.emit('driver:location:update', {
                lat: latitude,
                lng: longitude,
                rideId: activeRideIdRef.current || undefined,
              });
            },
            () => {},
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
          )
        : null;

      // Flush location right when driver switches back from external navigator app
      const handleVisibility = () => {
        if (document.visibilityState === 'visible' && 'geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              socket.emit('driver:location:update', {
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                rideId: activeRideIdRef.current || undefined,
              });
            },
            () => {},
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 }
          );
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        socket.off('connect', joinDriverPool);
        socket.off('ride:new', handleNewRide);
        if (socket.connected) socket.emit('driver:offline');
      };
    }
  }, [socket, user?.isOnline, queryClient, playNewOfferSound]);

  const { data: driverProfileFull } = useQuery({
    queryKey: ['driverProfileFull'],
    queryFn: driverApi.getMyProfileFull,
  });
  const driverProfile = driverProfileFull?.driverProfile;
  const docAlerts = driverProfileFull?.docAlerts ?? [];

  // Keep the request visible after the first driver sends an offer.
  const requests = useQuery({
    queryKey: ['activeRequests'],
    queryFn: () => rideApi.getActiveRides({ limit: 50 }),
    enabled: !!user?.isOnline,
  });

  const { showToast } = useToast();
  const { confirm } = useConfirm();

  const myOffers = useQuery({
    queryKey: ['myAcceptedOffers'],
    queryFn: () => offerApi.getMyOffers(),
    refetchInterval: isConnected ? false : 15_000,
  });

  const activeOffers = (myOffers.data?.data ?? []).flatMap(({ ride, ...offer }) =>
    offer.status === 'accepted' && ride && ['accepted', 'in_progress'].includes(ride.status) ? [{ ...offer, ride }] : [],
  );
  const pendingCounterOffers = (myOffers.data?.data ?? []).filter(
    (offer: any) => offer.status === 'pending' && offer.counterOffer?.status === 'pending' && offer.ride
  );
  const activeAcceptedOffer = selectedRideId
    ? activeOffers.find((offer) => offer.ride._id === selectedRideId)
    : activeOffers[0];

  useWakeLock(activeOffers.length > 0);

  // Keep the geolocation watcher's closure aware of the current ride without restarting it
  useEffect(() => {
    activeRideIdRef.current = activeAcceptedOffer?.ride?._id || null;
  }, [activeAcceptedOffer]);

  const arrivedMutation = useMutation({
    mutationFn: (rideId: string) => rideApi.markArrived(rideId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] });
      showToast("Yo'lovchiga kelganingiz haqida xabar yuborildi (5 daqiqa bepul kutish)", 'success');
    },
    onError: (err: unknown) => showToast((err as any)?.response?.data?.message || 'Xatolik', 'error'),
  });

  const respondCounterMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'accept' | 'reject' }) =>
      offerApi.respondCounterOffer(id, action),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] });
      showToast(vars.action === 'accept' ? 'Qarshi narx qabul qilindi!' : 'Qarshi narx rad etildi', 'info');
    },
    onError: (err: unknown) => showToast((err as any)?.response?.data?.message || 'Xatolik', 'error'),
  });

  const blockPassengerMutation = useMutation({
    mutationFn: authApi.blockPeer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['activeRequests'] });
      showToast("Yo'lovchi qora ro'yxatga qo'shildi", 'success');
    },
    onError: (err: unknown) => showToast((err as any)?.response?.data?.message || 'Xatolik', 'error'),
  });

  const startRideMutation = useMutation({
    mutationFn: rideApi.startRide,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] }),
    onError: () => showToast(t('errors.network'), 'error'),
  });

  const completeRideMutation = useMutation({
    mutationFn: (rideId: string) => rideApi.completeRide(rideId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] });
      queryClient.invalidateQueries({ queryKey: ['driverRideHistory'] });
      showToast('Safar muvaffaqiyatli yakunlandi!', 'success');
      navigate('/driver/history');
    },
    onError: (err: unknown) => showToast((err as any)?.response?.data?.message || 'Xatolik', 'error'),
  });

  const requestsList = requests.data?.data ?? [];
  const term = searchQuery.trim().toLocaleLowerCase(i18n.language);
  const cityTerm = filterCity.toLocaleLowerCase(i18n.language);
  const hasFilters = Boolean(term || minPrice || filterCity);
  const filteredRequests = requestsList.filter((ride) => {
    const origin = ride.startPoint.address.toLocaleLowerCase(i18n.language);
    const destination = ride.endPoint.address.toLocaleLowerCase(i18n.language);
    const matchesCity = !filterCity || ride.originCity === filterCity || ride.destinationCity === filterCity || origin.includes(cityTerm);
    return matchesCity && (!term || origin.includes(term) || destination.includes(term))
      && (!minPrice || ride.proposedPrice >= Number(minPrice));
  });

  function clearFilters() {
    setSearchQuery('');
    setMinPrice('');
    setFilterCity('');
  }

  return (
    <section className="journey-workspace" aria-labelledby="driver-orders-title">
      {chatRideId && chatPassenger && (
        <ChatModal key={chatRideId} isOpen rideId={chatRideId} recipientUser={chatPassenger}
          onClose={() => setSearchParams({}, { replace: true })} />
      )}
      {chatRideId && (chatRide.isError || (chatRide.isSuccess && !chatPassenger)) && (
        <div className="journey-card journey-empty" role="alert">
          <p>{t(chatRide.isError ? 'errors.network' : 'ridesUx.chatAfterAcceptance')}</p>
          <Button type="button" variant="secondary" onClick={() => setSearchParams({}, { replace: true })}>
            {t('common.cancel')}
          </Button>
        </div>
      )}

      <header className="journey-heading">
        <h1 id="driver-orders-title">{t('driver.home.title')}</h1>
        {user?.isOnline && <p>{t('journey.ordersHelp')}</p>}
      </header>

      <div className="driver-workspace-grid">
        <div className="driver-queue">
          {selectedRideId && myOffers.isSuccess && !myOffers.isFetching && !activeAcceptedOffer && (
            <div className="journey-card journey-empty" role="status">
              <p>{t('ridesUx.rideUnavailable')}</p>
              <Button type="button" variant="secondary" onClick={() => setSearchParams({}, { replace: true })}>
                {t('ridesUx.backToRequests')}
              </Button>
            </div>
          )}
          {activeAcceptedOffer && (
            <section className="journey-card journey-ride-summary">
              {activeOffers.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-1 border-b border-[var(--border)] scrollbar-hide">
                  <span className="text-[11px] font-bold text-[var(--text-secondary)] shrink-0">
                    Aktiv safarlar ({activeOffers.length}):
                  </span>
                  {activeOffers.map((item, idx) => {
                    const isCurrent = item.ride._id === activeAcceptedOffer.ride._id;
                    const passenger = 'passenger' in item.ride ? item.ride.passenger : null;
                    const passengerLabel = [passenger?.firstName, passenger?.lastName]
                      .filter(Boolean)
                      .join(' ') || `Yo'lovchi #${idx + 1}`;
                    return (
                      <button
                        key={item.ride._id}
                        type="button"
                        onClick={() => setSearchParams({ ride: item.ride._id }, { replace: true })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 border transition-all ${
                          isCurrent
                            ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                            : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)]'
                        }`}
                      >
                        {item.ride.rideType === 'parcel' ? '📦 ' : ''}{passengerLabel}
                      </button>
                    );
                  })}
                </div>
              )}
              <header className="journey-card-head">
                <h2>{t('ridesUx.active')}</h2>
                <span className="journey-status">{t('ridesUx.status.' + activeAcceptedOffer.ride.status)}</span>
              </header>
              <RouteLegs start={activeAcceptedOffer.ride.startPoint.address} end={activeAcceptedOffer.ride.endPoint.address} />
              {activeAcceptedOffer.ride.status === 'accepted' && (activeAcceptedOffer.ride as any).arrivedAt && (
                <WaitingTimer arrivedAt={(activeAcceptedOffer.ride as any).arrivedAt} />
              )}
              {(() => {
                const targetPoint =
                  activeAcceptedOffer.ride.status === 'in_progress'
                    ? (activeAcceptedOffer.ride as any).endPoint
                    : (activeAcceptedOffer.ride as any).startPoint;
                const coords = targetPoint?.location?.coordinates;
                if (!Array.isArray(coords) || coords.length !== 2) return null;
                return (
                  <ExternalNavButtons
                    lat={coords[1]}
                    lng={coords[0]}
                    label={targetPoint?.address}
                  />
                );
              })()}
              {(activeAcceptedOffer.ride.rideType === 'parcel' || activeAcceptedOffer.ride.scheduledAt) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {activeAcceptedOffer.ride.rideType === 'parcel' && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30 font-bold">
                      📦 Pochta
                      {activeAcceptedOffer.ride.parcelDetails?.description ? `: ${activeAcceptedOffer.ride.parcelDetails.description}` : ''}
                      {activeAcceptedOffer.ride.parcelDetails?.weightKg ? ` (${activeAcceptedOffer.ride.parcelDetails.weightKg} kg)` : ''}
                      {activeAcceptedOffer.ride.parcelDetails?.receiverPhone ? ` · Tel: ${activeAcceptedOffer.ride.parcelDetails.receiverPhone}` : ''}
                    </span>
                  )}
                  {activeAcceptedOffer.ride.scheduledAt && (
                    <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)] font-semibold">
                      📅 {new Date(activeAcceptedOffer.ride.scheduledAt).toLocaleString('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>
              )}
              <div className="journey-ride-foot">
                <strong>{t('ridesUx.fare', { fare: Number(activeAcceptedOffer.offeredPrice).toLocaleString(i18n.language) })}</strong>
                <div className="journey-action-row">
                  <Button type="button" variant="secondary" onClick={() => setSearchParams({ chat: activeAcceptedOffer.ride._id })}>
                    {t('pilot.chat')}
                  </Button>
                  {activeAcceptedOffer.ride.status === 'accepted' && !(activeAcceptedOffer.ride as any).arrivedAt && (
                    <Button
                      type="button"
                      variant="secondary"
                      loading={arrivedMutation.isPending}
                      leftIcon={<MapPin size={16} aria-hidden="true" />}
                      onClick={() => arrivedMutation.mutate(activeAcceptedOffer.ride._id)}
                    >
                      Keldim
                    </Button>
                  )}
                  {activeAcceptedOffer.ride.status === 'accepted' ? (
                    <Button type="button" className="journey-primary" loading={startRideMutation.isPending}
                      onClick={() => startRideMutation.mutate(activeAcceptedOffer.ride._id)}>
                      {t('journey.startRide')}
                    </Button>
                  ) : (
                    <Button type="button" className="journey-primary"
                      loading={completeRideMutation.isPending} leftIcon={<CheckCircle size={18} aria-hidden="true" />}
                      onClick={() => completeRideMutation.mutate(activeAcceptedOffer.ride._id)}>
                      {t('journey.completeRide')}
                    </Button>
                  )}
                  {'passenger' in activeAcceptedOffer.ride && (activeAcceptedOffer.ride as any).passenger?._id && (
                    <Button
                      type="button"
                      variant="ghost"
                      leftIcon={<ShieldBan size={15} />}
                      onClick={async () => {
                        const pId = (activeAcceptedOffer.ride as any).passenger._id;
                        const ok = await confirm({
                          title: "Yo'lovchini bloklash",
                          message: "Bu yo'lovchini qora ro'yxatga qo'shsangiz, kelajakda buyurtmalarini ko'rmaysiz.",
                          confirmLabel: 'Bloklash',
                          variant: 'danger',
                        });
                        if (ok) blockPassengerMutation.mutate(pId);
                      }}
                    >
                      Bloklash
                    </Button>
                  )}
                </div>
              </div>
              <RideSos rideId={activeAcceptedOffer.ride._id} />
            </section>
          )}

          {pendingCounterOffers.length > 0 && (
            <section className="journey-card space-y-3 border-amber-500/30 bg-amber-500/5">
              <header className="flex items-center gap-2 text-sm font-bold text-amber-500">
                <HandCoins size={17} />
                <span>Qarshi narx takliflari ({pendingCounterOffers.length})</span>
              </header>
              <div className="space-y-2.5">
                {pendingCounterOffers.map((offer: any) => (
                  <div key={offer._id} className="p-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border)] space-y-2 text-xs">
                    <p className="font-semibold text-[var(--text-primary)] truncate">
                      {offer.ride.startPoint?.address} → {offer.ride.endPoint?.address}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      Sizning narx: <span className="line-through">{Number(offer.offeredPrice).toLocaleString()}</span> →{' '}
                      <strong className="text-amber-500 text-sm">
                        {Number(offer.counterOffer.price).toLocaleString()} so&apos;m
                      </strong>
                      {offer.counterOffer.message ? ` · "${offer.counterOffer.message}"` : ''}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        loading={respondCounterMutation.isPending}
                        onClick={() => respondCounterMutation.mutate({ id: offer._id, action: 'reject' })}
                      >
                        Rad etish
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        className="flex-1"
                        loading={respondCounterMutation.isPending}
                        onClick={() => respondCounterMutation.mutate({ id: offer._id, action: 'accept' })}
                      >
                        Roziman
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!user?.isOnline ? (
            <section className="journey-card driver-offline">
              <div>
                <span className="journey-status">{t('journey.unavailable')}</span>
                <h2>{t('journey.driverReady')}</h2>
                <p>{t('journey.driverReadyHelp')}</p>
                <Button type="button" className="journey-primary" onClick={toggleAvailability} loading={availabilityPending}
                  rightIcon={<ArrowRight size={18} aria-hidden="true" />}>
                  {t('journey.goOnline')}
                </Button>
              </div>
            </section>
          ) : (
            <>
              <section className="journey-card driver-filter-card" aria-label={t('ridesUx.filter')}>
                <div className="driver-filter-bar">
                  <label className="driver-search-field">
                    <Search size={20} aria-hidden="true" />
                    <input type="search" aria-label={t('journey.findOrders')} placeholder={t('journey.findOrders')}
                      value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
                  </label>
                  <button type="button" className="planner-icon"
                    aria-expanded={showFilters} aria-controls={showFilters ? 'driver-filters' : undefined}
                    aria-label={t('ridesUx.filter')} onClick={() => setShowFilters(!showFilters)}>
                    <Filter size={20} aria-hidden="true" />
                  </button>
                </div>
                {showFilters && (
                  <div className="driver-filter-fields" id="driver-filters">
                    <label className="planner-field">
                      <span>{t('ridePlanner.city.start')}</span>
                      <select value={filterCity} onChange={(event) => setFilterCity(event.target.value)}>
                        <option value="">{t('ridesUx.all')}</option>
                        {UZBEKISTAN_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
                      </select>
                    </label>
                    <label className="planner-field">
                      <span>{t('journey.minPrice')}</span>
                      <input type="number" min={0} inputMode="numeric" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
                    </label>
                  </div>
                )}
              </section>
              {requests.isPending ? (
                <SkeletonCard count={3} />
              ) : requests.isError ? (
                <div className="journey-card journey-empty" role="alert">
                  <p>{t('ridesUx.loadError')}</p>
                  <Button type="button" variant="secondary" onClick={() => void requests.refetch()}>{t('ridesUx.retry')}</Button>
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="journey-card journey-empty">
                  <Route size={28} aria-hidden="true" />
                  <h2>{t(hasFilters ? 'journey.noMatches' : 'journey.noRequests')}</h2>
                  {hasFilters
                    ? <Button type="button" variant="secondary" onClick={clearFilters}>{t('journey.clearFilters')}</Button>
                    : <p>{t('journey.ordersHelp')}</p>}
                </div>
              ) : (
                <div className="driver-request-list">
                  <p className="journey-list-count" role="status">{t('journey.orderCount', { count: filteredRequests.length })}</p>
                  {filteredRequests.map((ride: any) => (
                    <article key={ride._id} className="journey-card driver-request">
                      <header className="journey-card-head">
                        <strong>{t('ridesUx.fare', { fare: ride.proposedPrice.toLocaleString(i18n.language) })}</strong>
                        <div className="flex items-center gap-1.5">
                          {ride.rideType === 'parcel' ? (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[11px] font-bold">
                              📦 Pochta
                            </span>
                          ) : (
                            <span className="journey-status"><Users size={16} aria-hidden="true" />{ride.passengerCount}</span>
                          )}
                          {ride.scheduledAt && (
                            <span className="px-2 py-0.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[10px] font-semibold text-[var(--text-secondary)]">
                              📅 {new Date(ride.scheduledAt).toLocaleString('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                      </header>
                      <RouteLegs start={ride.startPoint.address || t('ridesUx.addressAfterAcceptance')}
                        end={ride.endPoint.address || t('ridesUx.addressAfterAcceptance')} />
                      {(ride.dropoffType === 'exact_address' || ride.amenities?.femaleOnly || ride.amenities?.ac || ride.amenities?.luggage) && (
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                          {ride.dropoffType === 'exact_address' && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-400">
                              🏠 Aniq manzil
                            </span>
                          )}
                          {ride.amenities?.femaleOnly && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-400">
                              👩 Faqat ayollar
                            </span>
                          )}
                          {ride.amenities?.ac && (
                            <span className="px-2 py-0.5 rounded-md bg-[var(--accent)]/10 border border-[var(--accent)]/25 text-[var(--accent)]">
                              ❄️ Konditsioner
                            </span>
                          )}
                          {ride.amenities?.luggage && (
                            <span className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)]">
                              🧳 Yukxona
                            </span>
                          )}
                        </div>
                      )}
                      {ride.rideType === 'parcel' && ride.parcelDetails?.description && (
                        <p className="text-xs text-[var(--text-secondary)] bg-[var(--surface-2)] px-3 py-1.5 rounded-xl">
                          📦 {ride.parcelDetails.description}
                          {ride.parcelDetails.weightKg ? ` (${ride.parcelDetails.weightKg} kg)` : ''}
                        </p>
                      )}
                      <Link to={'/driver/offer/' + ride._id} className="driver-request-link">
                        {t('journey.sendOffer')} <ArrowRight size={17} aria-hidden="true" />
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {driverProfile && (
          <aside className="journey-card driver-car">
            <div className="driver-car-icon"><Car size={25} aria-hidden="true" /></div>
            <h2>{t('journey.car')}</h2>
            <p><strong>{driverProfile.carBrand}{driverProfile.carYear ? ' · ' + driverProfile.carYear : ''}</strong></p>
            <p>{[driverProfile.carColor, driverProfile.carNumber].filter(Boolean).join(' · ')}</p>
            <dl>
              <div><dt>{t('journey.totalRides')}</dt><dd>{driverProfile.totalRides ?? '—'}</dd></div>
              <div><dt>{t('journey.rating')}</dt><dd>{driverProfile.rating?.toFixed(1) ?? '—'}</dd></div>
            </dl>
            {docAlerts.length > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-500 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle size={14} /> Hujjat muddati ogohlantirishi
                </p>
                {docAlerts.map((alert) => (
                  <p key={alert.key}>
                    {alert.label}:{' '}
                    {alert.daysLeft < 0
                      ? `${Math.abs(alert.daysLeft)} kun oldin tugagan`
                      : `${alert.daysLeft} kun qoldi`}
                  </p>
                ))}
                <Link to="/driver/profile" className="inline-block underline font-bold mt-1">
                  Profilni yangilash
                </Link>
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  );
};

export default DriverHomePage;
