import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUpDown,
  CalendarClock,
  Car,
  ChevronDown,
  Crosshair,
  LocateFixed,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Navigation,
  Package,
  Plus,
  Route,
  SlidersHorizontal,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { triggerHaptic } from '../../hooks/useHaptic';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import MapView from '../../components/map/MapView';
import AddressAutocomplete from '../../components/map/AddressAutocomplete';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { rideApi } from '../../api/rideApi';
import { activeRideQuery, rideKeys } from '../../api/rideQueries';
import { forwardGeocode, reverseGeocode } from '../../api/geocodingApi';
import type { RouteDraft } from '../../store/savedRoutes';
import { useSocket } from '../../context/SocketContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import type { Coordinates } from '../../types';
import { useToast } from '../../components/common/useToast';
import { UZBEKISTAN_CITIES, CITY_COORDINATES } from '../../constants/cities';
import {
  calculateDistanceKm,
  estimateDriveDuration,
  calculateRecommendedPrice,
} from '../../utils/distance';

const TASHKENT_CENTER: Coordinates = CITY_COORDINATES.Toshkent;

const DEFAULT_PRICES = {
  city_center: 55000,
  exact_address: 65000,
} as const;

const POPULAR_ROUTES = [
  { from: 'Toshkent', to: 'Samarqand', price: 60000 },
  { from: 'Toshkent', to: "Farg'ona", price: 70000 },
  { from: 'Buxoro', to: 'Toshkent', price: 85000 },
  { from: 'Toshkent', to: 'Namangan', price: 65000 },
  { from: 'Andijon', to: 'Toshkent', price: 75000 },
] as const;

const QUICK_PLACES = [
  { name: '🏠 Chilonzor', city: 'Toshkent', address: 'Toshkent, Chilonzor tumani', coords: { lat: 41.277, lng: 69.206 } },
  { name: '✈️ Aeroport', city: 'Toshkent', address: 'Toshkent Xalqaro Aeroporti (TAS)', coords: { lat: 41.257, lng: 69.281 } },
  { name: '🚉 Shimoliy Vokzal', city: 'Toshkent', address: 'Toshkent Shimoliy Vokzal', coords: { lat: 41.295, lng: 69.283 } },
  { name: '🚌 Avtovokzal', city: 'Toshkent', address: 'Toshkent Avtovokzali', coords: { lat: 41.258, lng: 69.176 } },
] as const;

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

const UserHomePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const initialRoute = (location.state as { route?: RouteDraft } | null)?.route;
  const { socket } = useSocket();
  const queryClient = useQueryClient();
  const { lat, lng, loading: locating, refresh } = useGeolocation();
  const { showToast } = useToast();

  const [startAddress, setStartAddress] = useState(initialRoute?.start.address || 'Toshkent markazi');
  const [startCoords, setStartCoords] = useState<Coordinates>(initialRoute?.start.coords || TASHKENT_CENTER);
  const [endAddress, setEndAddress] = useState(initialRoute?.end.address || '');
  const [endCoords, setEndCoords] = useState<Coordinates | null>(initialRoute?.end.coords || null);
  const [originCity, setOriginCity] = useState(initialRoute?.start.city || 'Toshkent');
  const [destinationCity, setDestinationCity] = useState(initialRoute?.end.city || 'Samarqand');
  const [mapCenter, setMapCenter] = useState<Coordinates>(initialRoute?.start.coords || TASHKENT_CENTER);
  const [mapZoom, setMapZoom] = useState(12);
  const [proposedPrice, setProposedPrice] = useState(
    String(DEFAULT_PRICES[initialRoute?.dropoffType || 'city_center'])
  );
  const [passengerCount, setPassengerCount] = useState(1);
  const [dropoffType, setDropoffType] = useState<'city_center' | 'exact_address'>(
    initialRoute?.dropoffType || 'city_center'
  );
  const [comment, setComment] = useState('');
  const [pickingType, setPickingType] = useState<'start' | 'end'>('end');
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [rideType, setRideType] = useState<'passenger' | 'parcel'>('passenger');
  const [parcelDesc, setParcelDesc] = useState('');
  const [parcelWeight, setParcelWeight] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'online'>('cash');
  const [amenities, setAmenities] = useState({
    ac: true,
    luggage: true,
    femaleOnly: false,
    nonSmoking: true,
  });

  const { isListening, isSupported: isVoiceSupported, toggleListening } = useVoiceInput({
    onResult: async (transcript) => {
      showToast(`Ovoz orqali: "${transcript}"`, 'info');
      setIsResolvingAddress(true);
      const geo = await forwardGeocode(transcript);
      if (geo) {
        if (pickingType === 'start') {
          setStartCoords(geo.coords);
          setStartAddress(geo.address);
          setMapCenter(geo.coords);
          setMapZoom(15);
          setPickingType('end');
        } else {
          setEndCoords(geo.coords);
          setEndAddress(geo.address);
          setMapCenter(geo.coords);
          setMapZoom(15);
        }
      } else {
        if (pickingType === 'start') {
          setStartAddress(transcript);
          setPickingType('end');
        } else {
          setEndAddress(transcript);
          if (!endCoords) setEndCoords(CITY_COORDINATES[destinationCity] || startCoords);
        }
      }
      setIsResolvingAddress(false);
    },
    onError: () => {
      showToast("Ovozni aniqlab bo'lmadi. Qayta urinib ko'ring.", 'error');
    },
  });

  const routeMetrics = useMemo(() => {
    if (!startCoords || !endCoords) return null;
    const distanceKm = calculateDistanceKm(startCoords, endCoords);
    const duration = estimateDriveDuration(distanceKm);
    const pricing = calculateRecommendedPrice(distanceKm, dropoffType);
    return { distanceKm, duration, pricing };
  }, [startCoords, endCoords, dropoffType]);

  const { data: marketEstimate } = useQuery({
    queryKey: [
      'ridePriceEstimate',
      originCity,
      destinationCity,
      dropoffType,
      rideType === 'parcel' ? 1 : passengerCount,
      startCoords?.lat,
      startCoords?.lng,
      endCoords?.lat,
      endCoords?.lng,
    ],
    queryFn: () =>
      rideApi.getPriceEstimate({
        originCity,
        destinationCity,
        dropoffType,
        passengerCount: rideType === 'parcel' ? 1 : passengerCount,
        originLat: startCoords?.lat,
        originLng: startCoords?.lng,
        destLat: endCoords?.lat,
        destLng: endCoords?.lng,
      }),
    enabled: originCity !== destinationCity,
  });

  const effectiveMinPrice = marketEstimate?.estimatedMin ?? routeMetrics?.pricing.minPrice ?? 0;
  const effectiveMaxPrice = marketEstimate?.estimatedMax ?? routeMetrics?.pricing.maxPrice ?? 0;
  const effectiveRecommendedPrice = marketEstimate?.recommendedPrice ?? routeMetrics?.pricing.recommended ?? 0;

  const { data: activeRideData } = useQuery({
    ...activeRideQuery,
    retry: false,
  });

  useEffect(() => {
    const activeRide = activeRideData?.ride;
    if (activeRide) {
      if (['pending', 'offered', 'accepted', 'in_progress'].includes(activeRide.status)) {
        navigate(`/offers/${activeRide._id}`);
      }
    }
  }, [activeRideData, navigate]);

  useEffect(() => {
    if (!initialRoute && lat && lng) {
      const coords = { lat, lng };
      setStartCoords(coords);
      setMapCenter(coords);
      setMapZoom(15);
      setStartAddress('Mening joylashuvim');
      setPickingType('end');
    }
  }, [lat, lng, initialRoute]);

  const createRideMutation = useMutation({
    mutationFn: rideApi.createRide,
    onSuccess: (data: any) => {
      queryClient.setQueryData(rideKeys.active, { ride: data });
      queryClient.setQueryData(rideKeys.detail(data._id), data);
      if (socket) {
        socket.emit('ride:create', {
          rideId: data._id,
          startPoint: data.startPoint,
          endPoint: data.endPoint,
          proposedPrice: data.proposedPrice,
          passengerCount: data.passengerCount,
          dropoffType: data.dropoffType,
        });
      }
      navigate(`/offers/${data._id}`);
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Buyurtma yaratilmadi'), 'error'),
  });

  const handleSelectPopularRoute = (from: string, to: string, price: number) => {
    triggerHaptic(15);
    const fromCoords = CITY_COORDINATES[from] || TASHKENT_CENTER;
    const toCoords = CITY_COORDINATES[to] || CITY_COORDINATES.Samarqand;
    setOriginCity(from);
    setDestinationCity(to);
    setStartCoords(fromCoords);
    setStartAddress(`${from} markazi`);
    setEndCoords(toCoords);
    setEndAddress(`${to} markazi`);
    setProposedPrice(String(price));
    setMapCenter(toCoords);
    setMapZoom(7);
  };

  const handleOriginCityChange = (city: string) => {
    setOriginCity(city);
    const coords = CITY_COORDINATES[city];
    if (coords) {
      setStartCoords(coords);
      setStartAddress(`${city} markazi`);
      setMapCenter(coords);
      setMapZoom(11);
    }
  };

  const handleDestinationCityChange = (city: string) => {
    setDestinationCity(city);
    const coords = CITY_COORDINATES[city];
    if (coords) {
      setEndCoords(coords);
      setEndAddress(`${city} markazi`);
      setMapCenter(coords);
      setMapZoom(11);
    }
  };

  const handleCreateRide = () => {
    if (!startAddress || !endAddress || !endCoords || !proposedPrice) return;
    if (originCity === destinationCity) {
      showToast("Jo'nash va borish shahri bir xil bo'lishi mumkin emas", 'error');
      return;
    }
    if (isScheduled) {
      if (!scheduledAt) {
        showToast("Rejalashtirilgan jo'nash vaqtini tanlang", 'error');
        return;
      }
      if (new Date(scheduledAt).getTime() < Date.now() - 60_000) {
        showToast("Jo'nash vaqti hozirgi vaqtdan keyin bo'lishi kerak", 'error');
        return;
      }
    }

    const paymentLabel =
      paymentMethod === 'cash'
        ? "To'lov: Naqd"
        : paymentMethod === 'card'
          ? "To'lov: Karta"
          : "To'lov: Click/Payme";
    const combinedNotes = [paymentLabel, comment.trim()].filter(Boolean).join(' • ');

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
      passengerCount: rideType === 'parcel' ? 1 : passengerCount,
      notes: combinedNotes || undefined,
      amenities,
      rideType,
      scheduledAt: isScheduled && scheduledAt ? new Date(scheduledAt).toISOString() : null,
      parcelDetails:
        rideType === 'parcel'
          ? {
              description: parcelDesc.trim() || undefined,
              weightKg: parcelWeight ? Number(parcelWeight) : undefined,
              receiverPhone: receiverPhone.trim() || undefined,
            }
          : undefined,
    });
  };

  const handleMapClick = async (coords: Coordinates) => {
    setIsResolvingAddress(true);
    setMapCenter(coords);
    setMapZoom(15);

    const fallback = `Tanlangan nuqta (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`;
    const address = await reverseGeocode(coords).catch(() => fallback);

    if (pickingType === 'start') {
      setStartCoords(coords);
      setStartAddress(address || fallback);
      setPickingType('end');
    } else {
      setEndCoords(coords);
      setEndAddress(address || fallback);
    }

    setIsResolvingAddress(false);
  };

  const useMyLocation = () => {
    triggerHaptic(12);
    refresh();
    if (lat && lng) {
      const coords = { lat, lng };
      setStartCoords(coords);
      setStartAddress('Mening joylashuvim');
      setMapCenter(coords);
      setMapZoom(15);
      setPickingType('end');
    }
  };

  const handleSwapPoints = () => {
    triggerHaptic([15, 25]);
    const prevStartAddr = startAddress;
    const prevStartCoords = startCoords;
    const prevOrigin = originCity;

    setStartAddress(endAddress || `${destinationCity} markazi`);
    setStartCoords(endCoords || CITY_COORDINATES[destinationCity] || TASHKENT_CENTER);
    setOriginCity(destinationCity);

    setEndAddress(prevStartAddr);
    setEndCoords(prevStartCoords);
    setDestinationCity(prevOrigin);
  };

  const canCreateRide = Boolean(
    startAddress &&
    endAddress &&
    endCoords &&
    proposedPrice &&
    Number(proposedPrice) >= 1000 &&
    originCity !== destinationCity
  );

  const activeOptionsSummary = [
    paymentMethod === 'cash' ? '💵 Naqd' : paymentMethod === 'card' ? '💳 Karta' : '📱 Online',
    dropoffType === 'exact_address' ? '🏠 Aniq manzil' : '🏙️ Markaz',
    amenities.ac ? '❄️ AC' : null,
    amenities.femaleOnly ? '👩 Ayollar' : null,
  ].filter(Boolean);

  return (
    <div className="user-home-shell">
      <div className="user-home-map">
        <MapView
          startLocation={startCoords}
          endLocation={endCoords || undefined}
          center={mapCenter}
          zoom={mapZoom}
          height="100%"
          onMapClick={handleMapClick}
        />
      </div>

      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        className="trip-panel space-y-3.5"
      >
        {/* Header */}
        <div className="trip-panel-header">
          <div>
            <span className="trip-eyebrow">
              <Zap size={12} /> Shaharlararo safar
            </span>
            <h1 className="!text-xl !font-extrabold !leading-tight mt-0.5">Qayerga boramiz?</h1>
          </div>
          <div className="flex items-center gap-1.5">
            {isVoiceSupported && (
              <button
                type="button"
                onClick={toggleListening}
                title={isListening ? "To'xtatish" : 'Ovoz bilan manzil aytish'}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all ${
                  isListening
                    ? 'bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--accent)]'
                }`}
              >
                {isListening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
            )}
            <button
              className="trip-location-btn !w-10 !h-10 !rounded-xl"
              onClick={useMyLocation}
              disabled={locating}
              type="button"
              title="Mening joylashuvim"
            >
              <LocateFixed size={17} className={locating ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {isListening && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span className="truncate">Tinglanmoqda... Manzilni ayting</span>
          </div>
        )}

        {/* Passenger vs Parcel Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--surface-2)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setRideType('passenger');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              rideType === 'passenger'
                ? 'bg-[var(--accent)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Users size={14} /> Yo&apos;lovchi
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setRideType('parcel');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              rideType === 'parcel'
                ? 'bg-[var(--accent)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Package size={14} /> Pochta / Yuk
          </button>
        </div>

        {/* Backend-powered Address Autocomplete */}
        <AddressAutocomplete
          placeholder={
            pickingType === 'start'
              ? "Jo'nash manzilini yozib qidiring..."
              : 'Borish manzilini yozib qidiring...'
          }
          onSelect={({ address, coords }) => {
            triggerHaptic(12);
            if (pickingType === 'start') {
              setStartCoords(coords);
              setStartAddress(address);
              setPickingType('end');
            } else {
              setEndCoords(coords);
              setEndAddress(address);
            }
            setMapCenter(coords);
            setMapZoom(15);
          }}
        />

        {/* Popular Routes — 1-Tap Instant Fill */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-hide">
          {POPULAR_ROUTES.map((route) => {
            const isSelected = originCity === route.from && destinationCity === route.to && Boolean(endCoords);
            return (
              <button
                key={`${route.from}-${route.to}`}
                type="button"
                onClick={() => handleSelectPopularRoute(route.from, route.to, route.price)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 border transition-all ${
                  isSelected
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm'
                    : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--accent)]/40 hover:text-[var(--text-primary)]'
                }`}
              >
                {route.from} → {route.to}
              </button>
            );
          })}
        </div>

        {/* Route Points Card with 1-Tap Swap */}
        <div className="trip-points relative">
          <button
            type="button"
            onClick={() => setPickingType('start')}
            className={`trip-point ${pickingType === 'start' ? 'is-active' : ''}`}
          >
            <span className="trip-point-icon start">
              <Navigation size={15} />
            </span>
            <span>
              <small>{t('home.startPoint')}</small>
              <strong>{startAddress || "Boshlang'ich nuqtani tanlang"}</strong>
            </span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.85, rotate: 180 }}
            onClick={handleSwapPoints}
            title="Yo'nalishlarni almashtirish"
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-[var(--accent)] text-white shadow-md flex items-center justify-center border-2 border-[var(--surface-1)]"
          >
            <ArrowUpDown size={14} />
          </motion.button>

          <button
            type="button"
            onClick={() => setPickingType('end')}
            className={`trip-point ${pickingType === 'end' ? 'is-active' : ''}`}
          >
            <span className="trip-point-icon end">
              <MapPin size={15} />
            </span>
            <span>
              <small>{t('home.endPoint')}</small>
              <strong>{endAddress || 'Borish manzilini xaritadan tanlang'}</strong>
            </span>
          </button>
        </div>

        {/* Compact Map Hint + Quick Places */}
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] px-1">
          <span className="flex items-center gap-1.5 truncate">
            <Crosshair size={13} className="text-[var(--accent)] shrink-0" />
            {isResolvingAddress
              ? 'Manzil aniqlanmoqda...'
              : pickingType === 'start'
                ? 'Xaritadan jo‘nash nuqtasini bosing'
                : 'Xaritadan borish nuqtasini bosing'}
          </span>
        </div>

        {/* City Selectors (Synced with Map) */}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-w-0 flex-col gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
            Qaysi shahardan
            <select
              className="input-base min-w-0 !py-2 !text-xs !font-semibold"
              value={originCity}
              onChange={(e) => handleOriginCityChange(e.target.value)}
            >
              {UZBEKISTAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
            Qaysi shaharga
            <select
              className="input-base min-w-0 !py-2 !text-xs !font-semibold"
              value={destinationCity}
              onChange={(e) => handleDestinationCityChange(e.target.value)}
            >
              {UZBEKISTAN_CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Popular Intercity Routes (1-tap fill) */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
          {POPULAR_ROUTES.map((r) => {
            const active = originCity === r.from && destinationCity === r.to;
            return (
              <button
                key={`${r.from}-${r.to}`}
                type="button"
                onClick={() => handleSelectPopularRoute(r.from, r.to, r.price)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold shrink-0 border transition-all ${
                  active
                    ? 'bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {r.from} → {r.to}
              </button>
            );
          })}
        </div>

        {/* Single Clean Distance & Recommended Price Banner */}
        {(routeMetrics || marketEstimate) && (
          <div className="p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-primary)]">
                {routeMetrics
                  ? `📍 ${routeMetrics.distanceKm} km · ⏱ ${routeMetrics.duration}`
                  : `📍 ${originCity} → ${destinationCity}`}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {marketEstimate?.sampleCount && marketEstimate.sampleCount >= 3 ? 'Bozor narxi: ' : 'Tavsiya: '}
                {effectiveMinPrice.toLocaleString()} – {effectiveMaxPrice.toLocaleString()} so&apos;m
              </p>
            </div>
            {effectiveRecommendedPrice > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  setProposedPrice(String(effectiveRecommendedPrice));
                }}
                className="shrink-0 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-500/25 transition-colors"
              >
                <Sparkles size={12} />
                {(effectiveRecommendedPrice / 1000).toFixed(0)}k
              </button>
            )}
          </div>
        )}

        {/* Price & Passenger Count (or Parcel Details) */}
        {rideType === 'parcel' && (
          <div className="p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
            <p className="text-[11px] font-bold text-[var(--accent)] uppercase tracking-wide flex items-center gap-1.5">
              <Package size={13} /> Jo&apos;natma ma&apos;lumotlari
            </p>
            <input
              type="text"
              value={parcelDesc}
              onChange={(e) => setParcelDesc(e.target.value)}
              placeholder="Nima yuboryapsiz? (masalan: Hujjatlar, kichik quti)"
              className="input-base !py-2 !text-xs !min-h-[38px]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0.1"
                max="100"
                step="0.5"
                value={parcelWeight}
                onChange={(e) => setParcelWeight(e.target.value)}
                placeholder="Vazni (kg)"
                className="input-base !py-2 !text-xs !min-h-[38px]"
              />
              <input
                type="tel"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="Qabul qiluvchi tel."
                className="input-base !py-2 !text-xs !min-h-[38px]"
              />
            </div>
          </div>
        )}

        {/* Departure Time: Now vs Scheduled */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setIsScheduled(false);
              setScheduledAt('');
            }}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
              !isScheduled
                ? 'bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]'
                : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            ⚡ Hozir
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setIsScheduled(true);
            }}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 transition-all ${
              isScheduled
                ? 'bg-[var(--accent)]/15 border-[var(--accent)]/40 text-[var(--accent)]'
                : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            <CalendarClock size={12} /> Oldindan rejalashtirish
          </button>
        </div>

        {isScheduled && (
          <input
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
            className="input-base !py-2 !text-xs !min-h-[40px]"
          />
        )}

        <div className={rideType === 'parcel' ? 'grid grid-cols-1 gap-2.5' : 'grid grid-cols-[1fr_124px] gap-2.5 items-start'}>
          <div>
            <Input
              label={t('home.enterPrice')}
              type="number"
              min="1000"
              step="1000"
              placeholder="55000"
              value={proposedPrice}
              onChange={(e) => setProposedPrice(e.target.value)}
              className="!py-2.5 !font-bold"
            />
            <div className="flex gap-1.5 flex-wrap mt-1.5">
              {[5000, 10000, 20000].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setProposedPrice((prev) => String((Number(prev) || 0) + delta));
                  }}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg border bg-emerald-500/10 text-emerald-500 border-emerald-500/25 hover:bg-emerald-500/20 transition-all"
                >
                  +{delta / 1000}k
                </button>
              ))}
            </div>
          </div>

          {rideType === 'passenger' && (
            <div className="trip-passenger-control">
              <label className="!text-xs !font-medium !text-[var(--text-secondary)]">{t('home.passengers')}</label>
              <div className="!min-h-[44px]">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setPassengerCount(Math.max(1, passengerCount - 1));
                  }}
                >
                  <Minus size={15} />
                </button>
                <span>
                  <Users size={15} /> {passengerCount}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    setPassengerCount(Math.min(8, passengerCount + 1));
                  }}
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Extra Options (Payment, Amenities, Dropoff, Quick Places, Notes) */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/70 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setShowOptions((v) => !v);
            }}
            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal size={14} className="text-[var(--accent)] shrink-0" />
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                {activeOptionsSummary.map((item) => (
                  <span
                    key={item}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--surface-1)] border border-[var(--border)] text-[var(--text-secondary)] shrink-0"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
            <ChevronDown
              size={16}
              className={`text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ${
                showOptions ? 'rotate-180' : ''
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {showOptions && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="px-3.5 pb-3.5 pt-2 space-y-3 border-t border-[var(--border)]">
                  {/* Quick Tashkent hubs + Saved Home/Work from Settings */}
                  <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
                    {[
                      ...(localStorage.getItem('pref_home_address')
                        ? [{ name: '🏡 Uyim', address: localStorage.getItem('pref_home_address')!, city: originCity, coords: null as Coordinates | null }]
                        : []),
                      ...(localStorage.getItem('pref_work_address')
                        ? [{ name: '💼 Ishim', address: localStorage.getItem('pref_work_address')!, city: originCity, coords: null as Coordinates | null }]
                        : []),
                      ...QUICK_PLACES,
                    ].map((loc) => (
                      <button
                        key={loc.name}
                        type="button"
                        onClick={async () => {
                          triggerHaptic(10);
                          let resolvedCoords = loc.coords;
                          let resolvedAddress = loc.address;
                          if (!resolvedCoords) {
                            setIsResolvingAddress(true);
                            const geo = await forwardGeocode(loc.address);
                            setIsResolvingAddress(false);
                            if (geo) {
                              resolvedCoords = geo.coords;
                              resolvedAddress = geo.address;
                            } else {
                              resolvedCoords = CITY_COORDINATES[loc.city] || TASHKENT_CENTER;
                            }
                          }
                          if (pickingType === 'start') {
                            setStartCoords(resolvedCoords);
                            setStartAddress(resolvedAddress);
                            if (loc.coords) setOriginCity(loc.city);
                          } else {
                            setEndCoords(resolvedCoords);
                            setEndAddress(resolvedAddress);
                            if (loc.coords) setDestinationCity(loc.city);
                          }
                          setMapCenter(resolvedCoords);
                          setMapZoom(14);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 bg-[var(--surface-1)] border border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent)]/40"
                      >
                        {loc.name}
                      </button>
                    ))}
                  </div>

                  {/* Payment Method */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'cash', label: 'Naqd pul', icon: '💵' },
                      { id: 'card', label: 'Uzcard/Humo', icon: '💳' },
                      { id: 'online', label: 'Click/Payme', icon: '📱' },
                    ].map((method) => {
                      const isSelected = paymentMethod === method.id;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic(10);
                            setPaymentMethod(method.id as 'cash' | 'card' | 'online');
                          }}
                          className={`p-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1 transition-all ${
                            isSelected
                              ? 'bg-[var(--accent)]/15 border-[var(--accent)]/50 text-[var(--accent)] font-bold'
                              : 'bg-[var(--surface-1)] border-[var(--border)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <span>{method.icon}</span>
                          <span className="truncate">{method.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Amenities */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { key: 'ac', label: '❄️ Konditsioner' },
                      { key: 'luggage', label: '🧳 Katta yukxona' },
                      { key: 'femaleOnly', label: '👩 Ayollar uchun' },
                      { key: 'nonSmoking', label: '🚭 Chekilmaydi' },
                    ].map(({ key, label }) => {
                      const active = amenities[key as keyof typeof amenities];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setAmenities((prev) => ({
                              ...prev,
                              [key]: !prev[key as keyof typeof prev],
                            }))
                          }
                          className={`px-2.5 py-2 rounded-xl text-[11px] font-semibold border flex items-center justify-between transition-all ${
                            active
                              ? 'bg-[var(--accent)]/12 border-[var(--accent)]/40 text-[var(--text-primary)]'
                              : 'bg-[var(--surface-1)] border-[var(--border)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <span>{label}</span>
                          <span
                            className={`w-2 h-2 rounded-full ${
                              active ? 'bg-[var(--accent)]' : 'bg-[var(--border)]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Dropoff Type Toggle */}
                  <label className="trip-toggle-row !mb-0 !min-h-[46px] !px-3 !bg-[var(--surface-1)] !border !border-[var(--border)]">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Car size={16} className="shrink-0 text-[var(--accent)]" />
                      <span className="min-w-0 text-left">
                        <strong className="block text-xs">Aniq manzilgacha</strong>
                        <small className="block text-[10px] text-[var(--text-secondary)]">
                          {dropoffType === 'exact_address'
                            ? "Eshikkacha olib borish (+10k)"
                            : "Shahar markazigacha"}
                        </small>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={dropoffType === 'exact_address'}
                      onChange={(e) => {
                        const nextType = e.target.checked ? 'exact_address' : 'city_center';
                        setDropoffType(nextType);
                        setProposedPrice(String(DEFAULT_PRICES[nextType]));
                      }}
                    />
                    <span className={dropoffType === 'exact_address' ? 'trip-toggle is-on' : 'trip-toggle'} />
                  </label>

                  {/* Comment */}
                  <label className="trip-comment !mb-0 !min-h-[44px] !bg-[var(--surface-1)] !border !border-[var(--border)]">
                    <MessageSquare size={15} />
                    <input
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Haydovchi uchun izoh (masalan: yuk bor)..."
                    />
                  </label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Submit CTA */}
        <Button
          onClick={handleCreateRide}
          disabled={!canCreateRide || createRideMutation.isPending}
          variant="primary"
          size="lg"
          fullWidth
          className="trip-submit"
          loading={createRideMutation.isPending}
          rightIcon={<Route size={18} />}
        >
          {t('home.createRide')}
        </Button>
      </motion.section>
    </div>
  );
};

export default UserHomePage;
