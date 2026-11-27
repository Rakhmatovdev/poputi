import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowUpDown,
  Bookmark,
  Car,
  Crosshair,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Navigation,
  Plus,
  Route,
  Users,
} from 'lucide-react';
import { triggerHaptic } from '../../hooks/useHaptic';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import MapView from '../../components/map/MapView';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { rideApi } from '../../api/rideApi';
import { rideKeys } from '../../api/rideQueries';
import { emptySavedRoutes, routeKey, useSavedRoutes, type RouteDraft } from '../../store/savedRoutes';
import { useAuthStore } from '../../store/authStore';
import SavedRoutePicker from '../../components/ride/SavedRoutePicker';
import { forwardGeocode, reverseGeocode } from '../../api/geocodingApi';
import type { Coordinates } from '../../types';
import { useToast } from '../../components/common/useToast';
import { UZBEKISTAN_CITIES } from '../../constants/cities';
import {
  calculateDistanceKm,
  calculateRecommendedPrice,
} from '../../utils/distance';

const TASHKENT_CENTER: Coordinates = { lat: 41.311081, lng: 69.240562 };

const DEFAULT_PRICES = {
  city_center: 55000,
  exact_address: 65000,
} as const;

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

export default function RideComposer({ initialRoute }: { initialRoute?: RouteDraft }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accountId = useAuthStore((state) => state.user?._id ?? '');
  const routes = useSavedRoutes((state) => state.byAccount[accountId] ?? emptySavedRoutes);
  const saveRoute = useSavedRoutes((state) => state.save);
  const removeRoute = useSavedRoutes((state) => state.remove);
  const [locating, setLocating] = useState(false);
  const { showToast } = useToast();

  const [startAddress, setStartAddress] = useState(initialRoute?.start.address ?? '');
  const [startCoords, setStartCoords] = useState<Coordinates | null>(initialRoute?.start.coords ?? null);
  const [endAddress, setEndAddress] = useState(initialRoute?.end.address ?? '');
  const [endCoords, setEndCoords] = useState<Coordinates | null>(initialRoute?.end.coords ?? null);
  const [originCity, setOriginCity] = useState(initialRoute?.start.city ?? 'Toshkent');
  const [destinationCity, setDestinationCity] = useState(initialRoute?.end.city ?? 'Samarqand');
  const [mapCenter, setMapCenter] = useState<Coordinates>(initialRoute?.start.coords ?? TASHKENT_CENTER);
  const [mapZoom, setMapZoom] = useState(13);
  const [proposedPrice, setProposedPrice] = useState(String(DEFAULT_PRICES[initialRoute?.dropoffType ?? 'city_center']));
  const [passengerCount, setPassengerCount] = useState(1);
  const [dropoffType, setDropoffType] = useState<'city_center' | 'exact_address'>(initialRoute?.dropoffType ?? 'city_center');
  const [comment, setComment] = useState('');
  const [pickingType, setPickingType] = useState<'start' | 'end'>(initialRoute ? 'end' : 'start');
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [amenities, setAmenities] = useState({
    ac: true,
    luggage: true,
    femaleOnly: false,
    nonSmoking: true,
  });

  function setPoint(type: 'start' | 'end', coords: Coordinates, address: string) {
    setMapCenter(coords);
    setMapZoom(16);
    if (type === 'start') {
      setStartCoords(coords);
      setStartAddress(address);
      setPickingType('end');
    } else {
      setEndCoords(coords);
      setEndAddress(address);
    }
  }

  async function searchAddress(type: 'start' | 'end', query: string) {
    if (isResolvingAddress || locating) return;
    setIsResolvingAddress(true);
    try {
      const place = await forwardGeocode(query);
      if (place) setPoint(type, place.coords, place.address);
      else showToast(t('pilot.map.noResult'), 'error');
    } finally {
      setIsResolvingAddress(false);
    }
  }

  const { isListening, isSupported: isVoiceSupported, toggleListening } = useVoiceInput({
    onResult: (transcript) => {
      if (pickingType === 'start') setStartAddress(transcript);
      else setEndAddress(transcript);
      void searchAddress(pickingType, transcript);
    },
    onError: () => {
      showToast("Ovozni aniqlab bo'lmadi. Iltimos, qayta urinib ko'ring.", 'error');
    },
  });

  const distance = startCoords && endCoords ? calculateDistanceKm(startCoords, endCoords) : null;
  const suggestedFare = distance !== null ? calculateRecommendedPrice(distance, dropoffType) : null;
  const draft: RouteDraft | null = startCoords && endCoords && startAddress.trim() && endAddress.trim()
    ? {
        start: { address: startAddress.trim(), coords: startCoords, city: originCity },
        end: { address: endAddress.trim(), coords: endCoords, city: destinationCity },
        dropoffType,
      }
    : null;
  const draftId = draft && routeKey(draft);
  const isSaved = routes.some((route) => route.id === draftId);

  function applyRoute(route: RouteDraft) {
    setPoint('start', route.start.coords, route.start.address);
    setPoint('end', route.end.coords, route.end.address);
    setOriginCity(route.start.city ?? 'Toshkent');
    setDestinationCity(route.end.city ?? 'Samarqand');
    setDropoffType(route.dropoffType);
    setProposedPrice(String(DEFAULT_PRICES[route.dropoffType]));
  }

  const POPULAR_ROUTES = [
    { from: 'Toshkent', to: 'Samarqand', price: 60000 },
    { from: 'Toshkent', to: 'Farg\'ona', price: 70000 },
    { from: 'Buxoro', to: 'Toshkent', price: 80000 },
    { from: 'Toshkent', to: 'Namangan', price: 65000 },
    { from: 'Andijon', to: 'Toshkent', price: 75000 },
  ];

  const createRideMutation = useMutation({
    mutationFn: rideApi.createRide,
    onSuccess: (data) => {
      queryClient.setQueryData(rideKeys.active, { ride: data });
      queryClient.setQueryData(rideKeys.detail(data._id), data);
      navigate(`/offers/${data._id}`);
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Buyurtma yaratilmadi'), 'error'),
  });

  const handleCreateRide = () => {
    if (!startAddress.trim() || !endAddress.trim() || !startCoords || !endCoords || !validFare || isResolvingAddress || locating) return;
    if (originCity === destinationCity) {
      showToast("Jo'nash va borish shahri bir xil bo'lishi mumkin emas", 'error');
      return;
    }

    const combinedNotes = comment.trim();

    createRideMutation.mutate({
      startPoint: {
        address: startAddress,
        location: { coordinates: [startCoords.lng, startCoords.lat] },
      },
      endPoint: {
        address: endAddress,
        location: { coordinates: [endCoords.lng, endCoords.lat] },
      },
      originCity,
      destinationCity,
      proposedPrice: Number(proposedPrice),
      dropoffType,
      passengerCount,
      notes: combinedNotes || undefined,
      amenities,
    });
  };

  const handleMapClick = async (coords: Coordinates) => {
    if (isResolvingAddress || locating) return;
    setIsResolvingAddress(true);
    try {
      setPoint(pickingType, coords, await reverseGeocode(coords));
    } finally {
      setIsResolvingAddress(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      showToast(t('ridesUx.locationError'), 'error');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPoint('start', { lat: coords.latitude, lng: coords.longitude }, t('ridesUx.myLocation'));
        setLocating(false);
      },
      () => {
        setLocating(false);
        showToast(t('ridesUx.locationError'), 'error');
      },
      { timeout: 10000, maximumAge: 30000 },
    );
  };

  const validFare = Number.isFinite(Number(proposedPrice)) && Number(proposedPrice) >= 1000;
  const canCreateRide = Boolean(draft && validFare && originCity !== destinationCity && !isResolvingAddress && !locating);

  const handleSwapPoints = () => {
    triggerHaptic([15, 30, 15]);
    const tempAddr = startAddress;
    const tempCoords = startCoords;
    setStartAddress(endAddress);
    setStartCoords(endCoords);
    setEndAddress(tempAddr);
    setEndCoords(tempCoords);
    setOriginCity(destinationCity);
    setDestinationCity(originCity);
  };

  return (
    <div className="user-home-shell">
      <div className="user-home-map">
        <MapView
          startLocation={startCoords ?? undefined}
          endLocation={endCoords || undefined}
          center={mapCenter}
          zoom={mapZoom}
          height="100%"
          onMapClick={handleMapClick}
        />
      </div>

      <motion.section
        initial={{ opacity: 0, x: -28 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 22 }}
        className="trip-panel"
      >
        <div className="trip-panel-header">
          <div>
            <h1>{t('ridesUx.plan')}</h1>
            <p>{t('ridesUx.pickPoints')}</p>
          </div>
          <button className="trip-location-btn" onClick={useMyLocation} disabled={locating || isResolvingAddress} type="button" aria-label={t('ridesUx.myLocation')}>
            <LocateFixed size={18} className={locating ? 'animate-spin' : ''} />
          </button>
        </div>

        <SavedRoutePicker disabled={locating || isResolvingAddress} select={applyRoute} />

        <div className="flex items-center gap-2">
          <div className="trip-pick-mode flex-1" role="group" aria-label={t('ridesUx.pickPoints')}>
            <button
              type="button"
              aria-pressed={pickingType === 'start'} className={pickingType === 'start' ? 'is-active' : ''}
              onClick={() => setPickingType('start')}
            >
              <Navigation size={15} /> Qayerdan
            </button>
            <button
              type="button"
              aria-pressed={pickingType === 'end'} className={pickingType === 'end' ? 'is-active' : ''}
              onClick={() => setPickingType('end')}
            >
              <MapPin size={15} /> Qayerga
            </button>
          </div>

          {isVoiceSupported && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={toggleListening}
              title={isListening ? "Ovoz yozilmoqda... To'xtatish" : "Ovoz orqali manzil aytish"}
              className={`p-3 rounded-2xl border flex items-center justify-center transition-all ${
                isListening
                  ? 'bg-rose-500 text-white border-rose-400 shadow-lg shadow-rose-500/40 animate-pulse'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:text-amber-500 hover:border-amber-500/30'
              }`}
            >
              {isListening ? <MicOff size={17} /> : <Mic size={17} />}
            </motion.button>
          )}
        </div>

        {isListening && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold animate-pulse"
          >
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span className="truncate">Ovoz tinglanmoqda... Manzilni aniq ayting (masalan: Samarqand Registon)</span>
          </motion.div>
        )}

        <div className="trip-points relative">
          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            onClick={() => setPickingType('start')}
            className={`trip-point ${pickingType === 'start' ? 'is-active' : ''}`}
          >
            <span className="trip-point-icon start"><Navigation size={17} /></span>
            <span>
              <small>{t('home.startPoint')}</small>
              <strong>{startAddress || "Boshlang'ich nuqta tanlang"}</strong>
            </span>
          </motion.button>

          {/* 1-Tap Swap Button */}
          {startAddress && endAddress && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.85, rotate: 180 }}
              onClick={handleSwapPoints}
              title="Yo'nalishlarni almashtirish (Swap)"
              className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-[var(--accent)] text-white shadow-md flex items-center justify-center border-2 border-[var(--surface-1)] transition-transform"
            >
              <ArrowUpDown size={14} />
            </motion.button>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            onClick={() => setPickingType('end')}
            className={`trip-point ${pickingType === 'end' ? 'is-active' : ''}`}
          >
            <span className="trip-point-icon end"><MapPin size={17} /></span>
            <span>
              <small>{t('home.endPoint')}</small>
              <strong>{endAddress || 'Borish manzilini xaritadan tanlang'}</strong>
            </span>
          </motion.button>
        </div>

        <div className="trip-map-hint">
          <Crosshair size={15} />
          {isResolvingAddress
            ? 'Manzil aniqlanmoqda...'
            : pickingType === 'start'
              ? "Xaritada qayerdan chiqishingizni bosing"
              : "Xaritada qayerga borishingizni bosing"}
        </div>

        {/* Popular Route Pills */}
        <div className="mb-3">
          <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase mb-1.5">Ommabop Yo'nalishlar</p>
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {POPULAR_ROUTES.map((route, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setOriginCity(route.from);
                  setDestinationCity(route.to);
                  setProposedPrice(String(route.price));
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 border transition-all ${
                  originCity === route.from && destinationCity === route.to
                    ? 'bg-[var(--accent)] text-[var(--text-primary)] border-[var(--accent)] shadow-md'
                    : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--accent)]/50'
                }`}
              >
                {route.from} → {route.to}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2">
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
            Qaysi shahardan
            <select
              className="input-base min-w-0"
              value={originCity}
              onChange={(event) => setOriginCity(event.target.value)}
            >
              {UZBEKISTAN_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
            Qaysi shaharga
            <select
              className="input-base min-w-0"
              value={destinationCity}
              onChange={(event) => setDestinationCity(event.target.value)}
            >
              {UZBEKISTAN_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
        </div>

        {/* Amenities Selection */}
        <div className="mb-3 space-y-1.5">
          <p className="text-[11px] font-bold text-[var(--text-secondary)] uppercase">Safar qulayliklari</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAmenities((a) => ({ ...a, ac: !a.ac }))}
              className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-between transition-all ${
                amenities.ac
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              <span>❄️ Konditsioner</span>
              <span className={`w-2 h-2 rounded-full ${amenities.ac ? 'bg-amber-500' : 'bg-slate-500'}`} />
            </button>

            <button
              type="button"
              onClick={() => setAmenities((a) => ({ ...a, luggage: !a.luggage }))}
              className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-between transition-all ${
                amenities.luggage
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              <span>🧳 Katta Yukxona</span>
              <span className={`w-2 h-2 rounded-full ${amenities.luggage ? 'bg-amber-500' : 'bg-slate-500'}`} />
            </button>

            <button
              type="button"
              onClick={() => setAmenities((a) => ({ ...a, femaleOnly: !a.femaleOnly }))}
              className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-between transition-all ${
                amenities.femaleOnly
                  ? 'bg-purple-500/15 border-purple-500/40 text-purple-400'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              <span>👩 Ayollar uchun</span>
              <span className={`w-2 h-2 rounded-full ${amenities.femaleOnly ? 'bg-purple-500' : 'bg-slate-500'}`} />
            </button>

            <button
              type="button"
              onClick={() => setAmenities((a) => ({ ...a, nonSmoking: !a.nonSmoking }))}
              className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-between transition-all ${
                amenities.nonSmoking
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              <span>🚭 Chekilmaydi</span>
              <span className={`w-2 h-2 rounded-full ${amenities.nonSmoking ? 'bg-emerald-500' : 'bg-slate-500'}`} />
            </button>
          </div>
        </div>

        <p className="mb-3 text-sm text-[var(--text-secondary)]">{t('pilot.cash.method')}</p>

        <div className="mb-3 grid gap-2">
          {([
            { type: 'start', address: startAddress, update: setStartAddress },
            { type: 'end', address: endAddress, update: setEndAddress },
          ] as const).map(({ type, address, update }) => (
            <div key={type} className="flex min-w-0 gap-2">
              <input aria-label={t('pilot.map.' + type)} className="input-base min-w-0 flex-1 min-h-12"
                maxLength={300} disabled={isResolvingAddress || locating} placeholder={t('pilot.map.' + type)}
                value={address} onChange={(event) => update(event.target.value)} />
              <Button type="button" variant="secondary" className="min-h-12"
                disabled={isResolvingAddress || locating || address.trim().length < 3}
                aria-label={t('pilot.map.search') + ' · ' + t('pilot.map.' + type)}
                onClick={() => void searchAddress(type, address)}>
                <MapPin size={18} aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
        <label className="trip-toggle-row">
          <span className="flex min-w-0 items-center gap-3">
            <Car size={18} className="shrink-0 text-amber-400" />
            <span className="min-w-0 text-left">
              <strong className="block text-sm">Aniq manzilgacha olib borish</strong>
              <small className="mt-0.5 block text-[11px] text-[var(--text-secondary)]">
                {dropoffType === 'exact_address'
                  ? "Aniq manzil - default 65 000 so'm"
                  : "Shahar markazigacha - default 55 000 so'm"}
              </small>
            </span>
          </span>
          <input
            type="checkbox"
            className="sr-only"
            checked={dropoffType === 'exact_address'}
            onChange={(event) => {
              const nextType = event.target.checked ? 'exact_address' : 'city_center';
              setDropoffType(nextType);
              setProposedPrice(String(DEFAULT_PRICES[nextType]));
            }}
          />
          <span className={dropoffType === 'exact_address' ? 'trip-toggle is-on' : 'trip-toggle'} />
        </label>

        <label className="trip-comment">
          <MessageSquare size={16} />
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Haydovchi uchun izoh..."
          />
        </label>



        <div className="trip-details-grid">
          <div>
            <Input
              label={t('home.enterPrice')}
              type="number"
              min="1000"
              step="1000"
              placeholder="Masalan: 55000"
              value={proposedPrice}
              onChange={(e) => setProposedPrice(e.target.value)}
            />
            {/* Quick Price Pills */}
            <div className="flex gap-1.5 flex-wrap mt-2">
              {[30000, 50000, 70000, 100000, 150000].map((price) => (
                <button
                  key={price}
                  type="button"
                  onClick={() => setProposedPrice(String(price))}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition-all ${
                    proposedPrice === String(price)
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/40'
                  }`}
                >
                  {price / 1000}k
                </button>
              ))}
              {/* Delta increment buttons */}
              {[5000, 10000, 20000].map((delta) => (
                <button
                  key={`+${delta}`}
                  type="button"
                  onClick={() => setProposedPrice((prev) => String((Number(prev) || 0) + delta))}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 transition-all"
                >
                  +{delta / 1000}k
                </button>
              ))}
            </div>
          </div>

          <div className="trip-passenger-control">
            <label>{t('home.passengers')}</label>
            <div>
              <button type="button" onClick={() => setPassengerCount(Math.max(1, passengerCount - 1))}>
                <Minus size={15} />
              </button>
              <span><Users size={16} /> {passengerCount}</span>
              <button type="button" onClick={() => setPassengerCount(Math.min(8, passengerCount + 1))}>
                <Plus size={15} />
              </button>
            </div>
          </div>
        </div>

        {distance !== null && suggestedFare && (
          <div className="grid gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm">
            <p>{t('ridesUx.distance', { distance })}</p>
            <p className="text-[var(--text-secondary)]">
              {t('ridesUx.fareRange', {
                min: suggestedFare.minPrice.toLocaleString(), max: suggestedFare.maxPrice.toLocaleString(),
              })}
            </p>
          </div>
        )}

        {draft && accountId && (
          <Button type="button" variant="secondary" className="min-h-12" aria-pressed={isSaved}
            leftIcon={<Bookmark size={17} fill={isSaved ? 'currentColor' : 'none'} />}
            onClick={() => {
              if (isSaved && draftId) removeRoute(accountId, draftId);
              else saveRoute(accountId, draft);
            }}>
            {t(isSaved ? 'ridesUx.savedRemove' : 'ridesUx.save')}
          </Button>
        )}

        <Button
          onClick={handleCreateRide}
          disabled={!canCreateRide || createRideMutation.isPending}
          variant="primary"
          className="trip-submit"
          loading={createRideMutation.isPending}
          rightIcon={<Route size={18} />}
        >
          {t('home.createRide')}
        </Button>
      </motion.section>
    </div>
  );
}
