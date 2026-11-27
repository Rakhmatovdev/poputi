import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Filter, Search, Car, Users, BadgeCheck, CheckCircle } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { rideApi } from '../../api/rideApi';
import { driverApi } from '../../api/driverApi';
import { offerApi } from '../../api/offerApi';
import { useAuthStore } from '../../store/authStore';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../components/common/useToast';
import ChatModal from '../../components/common/ChatModal';
import RideSos from '../../components/ride/RideSos';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import SkeletonCard from '../../components/common/SkeletonCard';
import { UZBEKISTAN_CITIES } from '../../constants/cities';

import useSoundNotification from '../../hooks/useSoundNotification';

const DriverHomePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const chatRideId = searchParams.get('chat');
  const selectedRideId = searchParams.get('ride');
  const { socket } = useSocket();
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
    queryFn: () => rideApi.getRideById(chatRideId!),
    enabled: Boolean(chatRideId),
  });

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
      socket.emit('driver:online');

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

      return () => {
        if (watchId !== null) navigator.geolocation.clearWatch(watchId);
        socket.off('ride:new', handleNewRide);
        socket.emit('driver:offline');
      };
    }
  }, [socket, user?.isOnline, queryClient, playNewOfferSound]);

  const { data: driverProfile } = useQuery({
    queryKey: ['driverProfile'],
    queryFn: driverApi.getMyProfile,
  });

  // Keep the request visible after the first driver sends an offer.
  const { data: requests, isLoading } = useQuery({
    queryKey: ['activeRequests'],
    queryFn: () => rideApi.getActiveRides({ limit: 50 }),
    enabled: !!user?.isOnline,
  });

  const { showToast } = useToast();

  const { data: myOffersData } = useQuery({
    queryKey: ['myAcceptedOffers'],
    queryFn: () => offerApi.getMyOffers(),
    refetchInterval: 10000,
  });

  const activeOffers = (myOffersData as any)?.data?.filter(
    (offer: any) => offer.status === 'accepted' && offer.ride?.status && ['accepted', 'in_progress'].includes(offer.ride?.status)
  ) || [];
  const activeAcceptedOffer = activeOffers.find((offer: any) => offer.ride._id === selectedRideId) || activeOffers[0];

  // Keep the geolocation watcher's closure aware of the current ride without restarting it
  useEffect(() => {
    activeRideIdRef.current = activeAcceptedOffer?.ride?._id || null;
  }, [activeAcceptedOffer]);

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

  if (!user?.isOnline && !activeAcceptedOffer && !chatRideId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[calc(100vh-140px)] px-6 text-center">
        {/* Animated offline illustration */}
        <div className="relative mb-6">
          <div className="w-24 h-24 rounded-3xl bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-center text-4xl shadow-lg">
            📴
          </div>
          <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-rose-500 border-2 border-[var(--surface-1)] flex items-center justify-center">
            <span className="text-white text-[10px] font-black">✕</span>
          </div>
        </div>
        <h3 className="font-display font-bold text-xl mb-2 text-[var(--text-primary)]">
          Siz offline rejimdasiz
        </h3>
        <p className="text-sm text-[var(--text-secondary)] max-w-xs mb-6 leading-relaxed">
          Yangi buyurtmalarni ko'rish va taklif yuborish uchun yuqoridagi tugmani bosib online rejimga o'ting.
        </p>
        {/* Status indicator */}
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm font-semibold text-[var(--text-secondary)]">
          <span className="w-2 h-2 rounded-full bg-rose-400" />
          Hozir: Offline
        </div>
      </div>
    );
  }

  const requestsList = (requests as any)?.data || [];

  const filteredRequests = requestsList.filter((req: any) => {
    if (filterCity) {
      const isCityMatch = req.originCity === filterCity ||
                          req.destinationCity === filterCity ||
                          req.startPoint?.address?.toLowerCase().includes(filterCity.toLowerCase());
      if (!isCityMatch) return false;
    }

    const matchesSearch = 
      req.startPoint.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
      req.endPoint.address.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesPrice = minPrice ? req.proposedPrice >= Number(minPrice) : true;
    return matchesSearch && matchesPrice;
  });

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      {chatRideId && chatRide.data?.passenger && (
        <ChatModal isOpen rideId={chatRideId} recipientUser={chatRide.data.passenger}
          onClose={() => setSearchParams({}, { replace: true })} />
      )}
      {chatRideId && chatRide.isError && (
        <div role="alert">
          {t('errors.network')}
          <Button variant="ghost" onClick={() => setSearchParams({}, { replace: true })}>{t('common.cancel')}</Button>
        </div>
      )}
      {/* Active Accepted Ride Banner */}
      {activeAcceptedOffer && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl space-y-3"
        >
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-xs font-bold text-emerald-400 uppercase">Aktiv Safar</span>
          </div>
          <div className="text-xs text-[var(--text-secondary)] space-y-1">
            <p className="font-semibold text-[var(--text-primary)] truncate">
              {activeAcceptedOffer.ride?.startPoint?.address} → {activeAcceptedOffer.ride?.endPoint?.address}
            </p>
            <p className="text-emerald-400 font-bold">{Number(activeAcceptedOffer.offeredPrice || 0).toLocaleString()} so'm</p>
          </div>
          <button
            type="button"
            onClick={() => completeRideMutation.mutate(activeAcceptedOffer.ride._id)}
            disabled={completeRideMutation.isPending}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            <CheckCircle size={16} />
            {completeRideMutation.isPending ? 'Yakunlanmoqda...' : 'Safarni yakunlash'}
          </button>
          <Button type="button" variant="secondary" className="min-h-12"
            onClick={() => setSearchParams({ chat: activeAcceptedOffer.ride._id })}>
            {t('pilot.chat')}
          </Button>
          <RideSos rideId={activeAcceptedOffer.ride._id} />
        </motion.div>
      )}

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
            <Car size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate text-sm font-bold">
                {driverProfile?.carBrand || "Mashina ma'lumoti yuklanmoqda"}
                {driverProfile?.carYear ? ' · ' + driverProfile.carYear : ''}
              </h2>
              {driverProfile?.isApproved && <BadgeCheck size={18} className="shrink-0 text-emerald-500" />}
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {driverProfile
                ? driverProfile.carColor + ' · ' + driverProfile.carNumber
                : "Profil ma'lumotlari"}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Users size={14} />
                {driverProfile?.totalSeats || 0} ta joy
              </span>
              <span className={driverProfile?.isApproved ? 'font-semibold text-emerald-500' : 'font-semibold text-amber-500'}>
                {driverProfile?.isApproved ? 'Tasdiqlangan' : 'Tasdiq kutilmoqda'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Driver Daily Earnings & Analytics Widget */}
      <div className="p-4 bg-gradient-to-br from-[var(--surface-1)] to-[var(--surface-2)] border border-[var(--border)] rounded-2xl space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">Bugungi Statistika</p>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Aktiv Kun
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border)]">
            <p className="text-[10px] text-[var(--text-secondary)]">Jami Safarlar</p>
            <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">{driverProfile?.totalRides || 0}</p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--surface-1)] border border-[var(--border)]">
            <p className="text-[10px] text-[var(--text-secondary)]">Reyting</p>
            <p className="text-lg font-black text-amber-400 mt-0.5">⭐ {driverProfile?.rating?.toFixed(1) || '5.0'}</p>
          </div>
        </div>

        {/* Daily Goal Progress Bar */}
        <div className="space-y-1 pt-1">
          <div className="flex justify-between text-[11px] font-semibold">
            <span className="text-[var(--text-secondary)]">Kunlik maqsad</span>
            <span className="text-[var(--accent)] font-bold">{Math.min(driverProfile?.totalRides || 0, 5)} / 5 safar</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[var(--accent)] to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.min(((driverProfile?.totalRides || 0) / 5) * 100, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Header controls */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-3 flex items-center text-[var(--text-secondary)]">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Qayerdan / Qayerga qidirish..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-[var(--surface-1)] border border-[var(--border)] rounded-xl text-xs font-semibold focus:outline-none focus:border-[var(--accent)] glass"
          />
        </div>
        <button 
          onClick={() => setShowFilters(!showFilters)}
          className={`p-2.5 rounded-xl border border-[var(--border)] transition-all ${
            showFilters ? 'bg-[var(--accent)] text-[var(--text-primary)]' : 'bg-[var(--surface-1)] text-[var(--text-secondary)] glass'
          }`}
        >
          <Filter size={18} />
        </button>
      </div>

      {/* Expandable filters */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-xl space-y-3 glass">
              <Input
                label="Minimal narx (so'm)"
                type="number"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Masalan: 10000"
              />
              <div className="flex gap-1.5 flex-wrap pt-1">
                {[0, 30000, 50000, 100000].map((price) => (
                  <button
                    key={price}
                    type="button"
                    onClick={() => setMinPrice(price === 0 ? '' : String(price))}
                    className={`text-xs font-bold px-3 py-1 rounded-xl border transition-all ${
                      (price === 0 && !minPrice) || minPrice === String(price)
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/40'
                    }`}
                  >
                    {price === 0 ? 'Barchasi' : `> ${price / 1000}k so'm`}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* City filter chips */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wide">Shahar bo'yicha filtr</p>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => setFilterCity('')}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              !filterCity
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            Barchasi
          </button>
          {UZBEKISTAN_CITIES.slice(0, 12).map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setFilterCity(city === filterCity ? '' : city)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                filterCity === city
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/30'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Active Requests List */}
      <div>
        <h3 className="font-display font-bold text-lg mb-4 flex items-center justify-between mt-4">
          <span>{t('driver.home.title')}</span>
          <span className="text-xs bg-[var(--success)] text-white px-2 py-0.5 rounded-full font-bold">
            {filteredRequests.length}
          </span>
        </h3>

        {isLoading ? (
          <SkeletonCard count={4} />
        ) : filteredRequests.length === 0 ? (
          <div className="flex flex-col items-center py-12">
            {/* Animated radar for waiting state */}
            <div className="relative mb-5 flex items-center justify-center w-24 h-24">
              <span className="absolute inline-flex w-24 h-24 rounded-full bg-[var(--success)]/10 animate-radar" />
              <span className="absolute inline-flex w-16 h-16 rounded-full bg-[var(--success)]/15 animate-radar" style={{ animationDelay: '0.5s' }} />
              <span className="relative inline-flex w-10 h-10 rounded-full bg-[var(--success)]/20 items-center justify-center">
                <span className="text-2xl">📡</span>
              </span>
            </div>
            <p className="text-sm font-bold text-[var(--text-primary)] mb-1">
              {filterCity ? `${filterCity} bo'yicha buyurtma yo'q` : "Buyurtmalar kutilmoqda"}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              {filterCity ? '' : 'Yo\'lovchilar safar joylashtirganda siz xabardor bo\'lasiz'}
            </p>
            {filterCity && (
              <button type="button" onClick={() => setFilterCity('')} className="text-xs text-[var(--accent)] font-bold hover:underline">
                Filtrni tozalash
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRequests.map((req: any, idx: number) => (
              <motion.div
                key={req._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05, duration: 0.25 }}
                onClick={() => navigate(`/driver/offer/${req._id}`)}
                className="relative overflow-hidden p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl cursor-pointer transition-all duration-200 hover:border-[var(--accent)]/30 hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]"
              >
                {/* Top gradient accent */}
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-emerald-400 via-transparent to-rose-400 opacity-60" />

                {/* Time badge */}
                <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-[9px] font-bold text-[var(--text-secondary)]">
                    {new Date(req.createdAt).toLocaleTimeString('uz', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                {/* Route with visual connector */}
                <div className="flex gap-3 mb-3 pr-16">
                  <div className="flex flex-col items-center gap-1 pt-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-emerald-400/20 shrink-0" />
                    <div className="w-px flex-1 bg-gradient-to-b from-emerald-400/40 to-rose-400/40" style={{ minHeight: 16 }} />
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-400 ring-2 ring-rose-400/20 shrink-0" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <p className="text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-wider">Qayerdan</p>
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate leading-tight mt-0.5">{req.startPoint.address}</p>
                    </div>
                    <div>
                      <p className="text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-wider">Qayerga</p>
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate leading-tight mt-0.5">{req.endPoint.address}</p>
                    </div>
                  </div>
                </div>

                {/* Bottom row: price + seats + CTA */}
                <div className="flex items-center gap-2 pt-3 border-t border-[var(--border)]">
                  {/* Price */}
                  <div className="flex items-baseline gap-0.5">
                    <span className="text-lg font-black text-[var(--accent)] leading-none font-variant-numeric">
                      {req.proposedPrice.toLocaleString()}
                    </span>
                    <span className="text-[9px] font-bold text-[var(--text-secondary)]">so'm</span>
                  </div>

                  {/* Separator */}
                  <div className="w-px h-4 bg-[var(--border)]" />

                  {/* Passenger count */}
                  <div className="flex items-center gap-1 text-[var(--text-secondary)]">
                    <Users size={12} />
                    <span className="text-xs font-bold">{req.passengerCount}</span>
                  </div>

                  {req.originCity && (
                    <>
                      <div className="w-px h-4 bg-[var(--border)]" />
                      <span className="text-[10px] font-bold text-[var(--text-secondary)] truncate">{req.originCity} → {req.destinationCity}</span>
                    </>
                  )}

                  <div className="flex-1" />

                  {/* CTA chip */}
                  <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white text-[10px] font-black shrink-0">
                    Taklif yuborish →
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DriverHomePage;
