import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownUp, ArrowRight, Bookmark, Check, ChevronDown, CircleParking,
  LocateFixed, Map, MapPin, Mic, MicOff, Minus, Navigation, Plus, Search,
  Settings2, Snowflake, Users, Luggage, CigaretteOff, Banknote,
} from 'lucide-react';
import { triggerHaptic } from '../../hooks/useHaptic';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import MapView from '../../components/map/MapView';
import Button from '../../components/common/Button';
import { rideApi } from '../../api/rideApi';
import { rideKeys } from '../../api/rideQueries';
import { emptySavedRoutes, routeKey, useSavedRoutes, type RouteDraft } from '../../store/savedRoutes';
import { useAuthStore } from '../../store/authStore';
import SavedRoutePicker from '../../components/ride/SavedRoutePicker';
import { forwardGeocode, reverseGeocode } from '../../api/geocodingApi';
import type { Coordinates } from '../../types';
import { useToast } from '../../components/common/useToast';
import { UZBEKISTAN_CITIES } from '../../constants/cities';
import { calculateDistanceKm, calculateRecommendedPrice } from '../../utils/distance';

const TASHKENT_CENTER: Coordinates = { lat: 41.311081, lng: 69.240562 };
const POPULAR_ROUTES = [
  { from: 'Toshkent', to: 'Samarqand', price: 60000 },
  { from: 'Toshkent', to: "Farg'ona", price: 70000 },
  { from: 'Buxoro', to: 'Toshkent', price: 80000 },
  { from: 'Toshkent', to: 'Namangan', price: 65000 },
  { from: 'Andijon', to: 'Toshkent', price: 75000 },
];
const AMENITIES = [
  { key: 'ac', icon: Snowflake },
  { key: 'luggage', icon: Luggage },
  { key: 'femaleOnly', icon: Users },
  { key: 'nonSmoking', icon: CigaretteOff },
] as const;
const DEFAULT_PRICES = { city_center: 55000, exact_address: 65000 } as const;

type Point = 'start' | 'end';
type Dropoff = keyof typeof DEFAULT_PRICES;

export default function RideComposer({ initialRoute }: { initialRoute?: RouteDraft }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const accountId = useAuthStore((state) => state.user?._id ?? '');
  const routes = useSavedRoutes((state) => state.byAccount[accountId] ?? emptySavedRoutes);
  const saveRoute = useSavedRoutes((state) => state.save);
  const removeRoute = useSavedRoutes((state) => state.remove);

  const [startAddress, setStartAddress] = useState(initialRoute?.start.address ?? '');
  const [startCoords, setStartCoords] = useState<Coordinates | null>(initialRoute?.start.coords ?? null);
  const [endAddress, setEndAddress] = useState(initialRoute?.end.address ?? '');
  const [endCoords, setEndCoords] = useState<Coordinates | null>(initialRoute?.end.coords ?? null);
  const [originCity, setOriginCity] = useState(initialRoute?.start.city ?? 'Toshkent');
  const [destinationCity, setDestinationCity] = useState(initialRoute?.end.city ?? 'Samarqand');
  const [mapCenter, setMapCenter] = useState(initialRoute?.start.coords ?? TASHKENT_CENTER);
  const [mapZoom, setMapZoom] = useState(13);
  const [pickingType, setPickingType] = useState<Point>(initialRoute ? 'end' : 'start');
  const [locating, setLocating] = useState(false);
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [dropoffType, setDropoffType] = useState<Dropoff>(initialRoute?.dropoffType ?? 'city_center');
  const [proposedPrice, setProposedPrice] = useState(String(DEFAULT_PRICES[initialRoute?.dropoffType ?? 'city_center']));
  const [passengerCount, setPassengerCount] = useState(1);
  const [comment, setComment] = useState('');
  const [amenities, setAmenities] = useState({ ac: true, luggage: true, femaleOnly: false, nonSmoking: true });
  const busy = isResolvingAddress || locating;

  function updateAddress(type: Point, address: string) {
    if (type === 'start') {
      setStartAddress(address);
      setStartCoords(null);
    } else {
      setEndAddress(address);
      setEndCoords(null);
    }
  }

  function setPoint(type: Point, coords: Coordinates, address: string) {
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

  async function searchAddress(type: Point, query: string) {
    if (busy || query.trim().length < 3) return;
    setIsResolvingAddress(true);
    try {
      const place = await forwardGeocode(query);
      if (place) setPoint(type, place.coords, place.address);
      else showToast(t('pilot.map.noResult'), 'error');
    } finally {
      setIsResolvingAddress(false);
    }
  }

  async function handleMapClick(coords: Coordinates) {
    if (busy) return;
    setIsResolvingAddress(true);
    try {
      setPoint(pickingType, coords, await reverseGeocode(coords));
    } finally {
      setIsResolvingAddress(false);
    }
  }

  const { isListening, isSupported: isVoiceSupported, toggleListening } = useVoiceInput({
    onResult: (transcript) => {
      updateAddress(pickingType, transcript);
      void searchAddress(pickingType, transcript);
    },
    onError: () => showToast(t('ridePlanner.voiceError'), 'error'),
  });

  function useMyLocation() {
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
  }

  function applyRoute(route: RouteDraft) {
    setPoint('start', route.start.coords, route.start.address);
    setPoint('end', route.end.coords, route.end.address);
    setOriginCity(route.start.city ?? 'Toshkent');
    setDestinationCity(route.end.city ?? 'Samarqand');
    setDropoffType(route.dropoffType);
    setProposedPrice(String(DEFAULT_PRICES[route.dropoffType]));
  }

  function selectPopularRoute({ from, to, price }: (typeof POPULAR_ROUTES)[number]) {
    if (originCity !== from) updateAddress('start', '');
    if (destinationCity !== to) updateAddress('end', '');
    setOriginCity(from);
    setDestinationCity(to);
    setProposedPrice(String(price));
    setPickingType(startCoords && originCity === from ? 'end' : 'start');
  }

  function swapPoints() {
    triggerHaptic([15, 30, 15]);
    setStartAddress(endAddress);
    setStartCoords(endCoords);
    setEndAddress(startAddress);
    setEndCoords(startCoords);
    setOriginCity(destinationCity);
    setDestinationCity(originCity);
    if (!endCoords && startCoords) setPickingType('start');
    if (endCoords && !startCoords) setPickingType('end');
  }

  function selectDropoff(nextType: Dropoff) {
    if (nextType === dropoffType) return;
    setProposedPrice((price) => price === String(DEFAULT_PRICES[dropoffType])
      ? String(DEFAULT_PRICES[nextType])
      : price);
    setDropoffType(nextType);
  }

  const draft: RouteDraft | null = startCoords && endCoords && startAddress.trim() && endAddress.trim()
    ? {
        start: { address: startAddress.trim(), coords: startCoords, city: originCity },
        end: { address: endAddress.trim(), coords: endCoords, city: destinationCity },
        dropoffType,
      }
    : null;
  const draftId = draft && routeKey(draft);
  const isSaved = routes.some((route) => route.id === draftId);
  const distance = startCoords && endCoords ? calculateDistanceKm(startCoords, endCoords) : null;
  const suggestedFare = distance !== null ? calculateRecommendedPrice(distance, dropoffType) : null;
  const { data: marketEstimate } = useQuery({
    queryKey: [
      'ridePriceEstimate',
      originCity,
      destinationCity,
      dropoffType,
      passengerCount,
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
        passengerCount,
        originLat: startCoords?.lat,
        originLng: startCoords?.lng,
        destLat: endCoords?.lat,
        destLng: endCoords?.lng,
      }),
    enabled: originCity !== destinationCity,
  });
  const effectiveSuggested = marketEstimate?.recommendedPrice ?? suggestedFare?.recommended ?? null;
  const fare = Number(proposedPrice);
  const validFare = Number.isFinite(fare) && fare >= 1000;
  const sameCity = originCity === destinationCity;

  const createRide = useMutation({
    mutationFn: rideApi.createRide,
    onSuccess: (ride) => {
      queryClient.setQueryData(rideKeys.active, { ride });
      queryClient.setQueryData(rideKeys.detail(ride._id), ride);
      navigate('/offers/' + ride._id);
    },
    onError: (error: { response?: { data?: { message?: string } } }) =>
      showToast(error?.response?.data?.message || t('ridePlanner.createError'), 'error'),
  });

  function submitRide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !validFare || sameCity || busy || createRide.isPending) return;
    createRide.mutate({
      startPoint: { address: draft.start.address, location: { coordinates: [draft.start.coords.lng, draft.start.coords.lat] } },
      endPoint: { address: draft.end.address, location: { coordinates: [draft.end.coords.lng, draft.end.coords.lat] } },
      originCity,
      destinationCity,
      proposedPrice: fare,
      dropoffType,
      passengerCount,
      notes: comment.trim() || undefined,
      amenities,
    });
  }

  const points = [
    { type: 'start', address: startAddress, coords: startCoords, city: originCity, setCity: setOriginCity, icon: Navigation },
    { type: 'end', address: endAddress, coords: endCoords, city: destinationCity, setCity: setDestinationCity, icon: MapPin },
  ] as const;
  const mapStatus = busy
    ? t('ridePlanner.locating')
    : startCoords && endCoords
      ? t('ridesUx.distance', { distance })
      : t('ridePlanner.mapHint.' + pickingType);
  const submitHint = sameCity
    ? t('ridePlanner.sameCity')
    : !draft
      ? t('ridePlanner.missingPoints')
      : !validFare ? t('ridePlanner.minFare') : '';

  return (
    <section className="planner-page" aria-labelledby="planner-title">
      <header className="journey-heading">
        <h1 id="planner-title">{t('ridePlanner.title')}</h1>
        <p>{t('ridesUx.pickPoints')}</p>
      </header>

      <form className="planner-grid" onSubmit={submitRide} noValidate>
        <section className="planner-card planner-route" aria-labelledby="planner-route-title">
          <header className="planner-card-heading">
            <h2 id="planner-route-title">{t('ridePlanner.route')}</h2>
            <div className="planner-tools">
              {isVoiceSupported && (
                <button type="button" className="planner-icon" onClick={toggleListening}
                  disabled={busy && !isListening} aria-pressed={isListening}
                  title={t('ridePlanner.voice')} aria-label={t('ridePlanner.voice')}>
                  {isListening ? <MicOff size={19} /> : <Mic size={19} />}
                </button>
              )}
              <button type="button" className="planner-icon" onClick={useMyLocation}
                disabled={busy} title={t('ridesUx.myLocation')} aria-label={t('ridesUx.myLocation')}>
                <LocateFixed size={20} />
              </button>
            </div>
          </header>

          {isListening && <p role="status" className="planner-feedback">{t('ridePlanner.listening')}</p>}

          <div className="planner-endpoints">
            {points.map(({ type, address, coords, city, setCity, icon: Icon }) => (
              <div key={type} className="planner-endpoint" data-point={type}>
                <span className="planner-marker" data-ready={Boolean(coords)} aria-hidden="true">
                  {coords ? <Check size={16} /> : <Icon size={16} />}
                </span>
                <div className="planner-address">
                  <label htmlFor={'planner-address-' + type}>{t('pilot.map.' + type)}</label>
                  <input id={'planner-address-' + type} type="text" maxLength={300}
                    placeholder={t('ridePlanner.addressPlaceholder')}
                    value={address} disabled={busy}
                    onFocus={() => setPickingType(type)}
                    onChange={(event) => updateAddress(type, event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void searchAddress(type, address);
                      }
                    }}
                  />
                  <select value={city} onChange={(event) => setCity(event.target.value)}
                    aria-label={t('ridePlanner.city.' + type)}>
                    {UZBEKISTAN_CITIES.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </div>
                <button type="button" className="planner-icon" disabled={busy || address.trim().length < 3}
                  aria-label={t('pilot.map.search') + ' · ' + t('pilot.map.' + type)}
                  onClick={() => void searchAddress(type, address)}>
                  <Search size={18} aria-hidden="true" />
                </button>
              </div>
            ))}
            <button type="button" className="planner-icon planner-swap" onClick={swapPoints}
              disabled={busy} title={t('ridePlanner.swap')} aria-label={t('ridePlanner.swap')}>
              <ArrowDownUp size={17} />
            </button>
          </div>

          <div className="planner-popular">
            <h3>{t('ridePlanner.popular')}</h3>
            <div className="planner-chips">
              {POPULAR_ROUTES.map((route) => (
                <button key={route.from + route.to} type="button" disabled={busy}
                  aria-pressed={route.from === originCity && route.to === destinationCity}
                  onClick={() => selectPopularRoute(route)}>
                  {route.from}<ArrowRight size={13} aria-hidden="true" />{route.to}
                </button>
              ))}
            </div>
          </div>
          <SavedRoutePicker disabled={busy} select={applyRoute} />
        </section>

        <section className="planner-card planner-map" aria-labelledby="planner-map-title">
          <header className="planner-card-heading">
            <h2 id="planner-map-title"><Map size={19} aria-hidden="true" /> {t('ridePlanner.map')}</h2>
            <div className="planner-map-mode" role="group" aria-label={t('ridePlanner.map')}>
              {points.map(({ type }) => (
                <button key={type} type="button" disabled={busy} aria-pressed={pickingType === type}
                  onClick={() => setPickingType(type)}>{t('ridePlanner.pin.' + type)}</button>
              ))}
            </div>
          </header>
          <div className="planner-map-view">
            <MapView startLocation={startCoords ?? undefined} endLocation={endCoords ?? undefined}
              center={mapCenter} zoom={mapZoom} onMapClick={handleMapClick} scrollWheelZoom={false}
              unavailableLabel={t('ridePlanner.mapUnavailable')} />
          </div>
          <p className="planner-map-status" role="status" data-guide={!busy && distance === null}>
            <MapPin size={16} aria-hidden="true" />{mapStatus}
          </p>
        </section>

        <section className="planner-card planner-details" aria-labelledby="planner-details-title">
          <header className="planner-card-heading">
            <h2 id="planner-details-title">{t('ridePlanner.details')}</h2>
          </header>
          <div className="planner-detail-grid">
            <label className="planner-field">
              <span>{t('ridePlanner.fare')}</span>
              <span className="planner-fare">
                <input type="number" inputMode="numeric" min={1000} step={1000}
                  value={proposedPrice} onChange={(event) => setProposedPrice(event.target.value)} />
                <span>UZS</span>
              </span>
            </label>
            <div className="planner-field">
              <span id="planner-seats">{t('home.passengers')}</span>
              <div className="planner-stepper" role="group" aria-labelledby="planner-seats">
                <button type="button" disabled={passengerCount <= 1}
                  aria-label={t('ridePlanner.fewer')} onClick={() => setPassengerCount((count) => Math.max(1, count - 1))}>
                  <Minus size={17} />
                </button>
                <output aria-live="polite">{passengerCount}</output>
                <button type="button" disabled={passengerCount >= 8}
                  aria-label={t('ridePlanner.more')} onClick={() => setPassengerCount((count) => Math.min(8, count + 1))}>
                  <Plus size={17} />
                </button>
              </div>
            </div>
          </div>

          {(effectiveSuggested || marketEstimate) && (
            <button type="button" className="planner-suggestion"
              onClick={() => setProposedPrice(String(effectiveSuggested))}>
              <Banknote size={18} aria-hidden="true" />
              <span>
                {marketEstimate
                  ? `Bozor narxi: ${marketEstimate.estimatedMin.toLocaleString(i18n.language)} – ${marketEstimate.estimatedMax.toLocaleString(i18n.language)} so'm · Tavsiya: ${marketEstimate.recommendedPrice.toLocaleString(i18n.language)}`
                  : t('ridePlanner.useFare', { fare: effectiveSuggested!.toLocaleString(i18n.language) })}
              </span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          )}

          <fieldset className="planner-dropoff">
            <legend>{t('ridePlanner.dropoff')}</legend>
            {([
              { type: 'city_center', icon: CircleParking },
              { type: 'exact_address', icon: MapPin },
            ] as const).map(({ type, icon: Icon }) => (
              <label key={type}>
                <input type="radio" name="dropoff" checked={dropoffType === type} onChange={() => selectDropoff(type)} />
                <Icon size={17} aria-hidden="true" />
                <span>{t('ridePlanner.' + type)}</span>
              </label>
            ))}
          </fieldset>

          <details className="planner-options">
            <summary><Settings2 size={18} aria-hidden="true" /><span>{t('ridePlanner.options')}</span><ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="planner-options-body">
              <div className="planner-amenities">
                {AMENITIES.map(({ key, icon: Icon }) => (
                  <label key={key}>
                    <input type="checkbox" checked={amenities[key]}
                      onChange={(event) => setAmenities({ ...amenities, [key]: event.target.checked })} />
                    <Icon size={17} aria-hidden="true" /><span>{t('ridePlanner.amenities.' + key)}</span>
                  </label>
                ))}
              </div>
              <label className="planner-field">
                <span>{t('ridePlanner.note')}</span>
                <textarea rows={2} value={comment} onChange={(event) => setComment(event.target.value)} />
              </label>
            </div>
          </details>

          <footer className="planner-footer">
            <p className="planner-payment"><Banknote size={17} aria-hidden="true" />{t('ridePlanner.cash')}</p>
            <div className="planner-actions">
              {draft && accountId && (
                <button type="button" className="planner-icon" aria-pressed={isSaved}
                  title={t(isSaved ? 'ridesUx.savedRemove' : 'ridesUx.save')}
                  aria-label={t(isSaved ? 'ridesUx.savedRemove' : 'ridesUx.save')}
                  onClick={() => {
                    if (isSaved && draftId) removeRoute(accountId, draftId);
                    else saveRoute(accountId, draft);
                  }}>
                  <Bookmark size={20} fill={isSaved ? 'currentColor' : 'none'} />
                </button>
              )}
              <Button type="submit" className="journey-primary" loading={createRide.isPending}
                disabled={!draft || !validFare || sameCity || busy} rightIcon={<ArrowRight size={19} aria-hidden="true" />}
                aria-describedby={submitHint ? 'planner-submit-hint' : undefined}>
                {t('home.createRide')}
              </Button>
            </div>
            {submitHint && <p id="planner-submit-hint" role="status" className="planner-feedback">{submitHint}</p>}
          </footer>
        </section>
      </form>
    </section>
  );
}
