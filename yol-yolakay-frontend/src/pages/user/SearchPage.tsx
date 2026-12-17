import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BadgeCheck,
  Calendar,
  Car,
  ChevronDown,
  Clock,
  Search,
  SlidersHorizontal,
  Star,
  Users,
} from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import { driverTripApi, type PublicDriverTrip } from '../../api/driverTripApi';
import { rideKeys } from '../../api/rideQueries';
import { UZBEKISTAN_CITIES } from '../../constants/cities';
import Button from '../../components/common/Button';
import SkeletonCard from '../../components/common/SkeletonCard';
import RouteLegs from '../../components/ride/RouteLegs';
import { useToast } from '../../components/common/useToast';
import { triggerHaptic } from '../../hooks/useHaptic';
import type { Ride } from '../../types';

const emptyFilters = { address: '', fromDate: '', toDate: '', minPrice: '', maxPrice: '' };
type Filters = typeof emptyFilters;

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

export default function SearchPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'trips' | 'rides'>('trips');

  // Public Driver Trips filters (BlaBlaCar mode)
  const [originCity, setOriginCity] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [tripDate, setTripDate] = useState('');
  const [seatsNeeded, setSeatsNeeded] = useState(1);
  const [femaleOnly, setFemaleOnly] = useState(false);

  const publicTripsQuery = useQuery({
    queryKey: ['publicDriverTrips', originCity, destinationCity, tripDate, seatsNeeded, femaleOnly],
    queryFn: () =>
      driverTripApi.searchPublic({
        originCity: originCity || undefined,
        destinationCity: destinationCity || undefined,
        date: tripDate || undefined,
        minSeats: seatsNeeded,
        femaleOnly: femaleOnly || undefined,
      }),
    enabled: activeTab === 'trips',
  });

  const bookTripMutation = useMutation({
    mutationFn: ({ tripId, seats }: { tripId: string; seats: number }) =>
      driverTripApi.bookTrip(tripId, { seats }),
    onSuccess: (data) => {
      triggerHaptic([20, 40]);
      queryClient.invalidateQueries({ queryKey: ['publicDriverTrips'] });
      queryClient.invalidateQueries({ queryKey: rideKeys.active });
      showToast('Joy muvaffaqiyatli band qilindi!', 'success');
      if (data.ride?._id) {
        navigate(`/offers/${data.ride._id}`);
      }
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Joy band qilinmadi'), 'error'),
  });

  // Personal rides search (existing tab)
  const [filters, setFilters] = useState(emptyFilters);
  const [submitted, setSubmitted] = useState<Filters | null>(null);
  const results = useQuery({
    queryKey: ['searchRides', submitted],
    enabled: activeTab === 'rides' && submitted !== null,
    queryFn: () =>
      rideApi.searchRides({
        fromAddress: submitted?.address || undefined,
        dateFrom: submitted?.fromDate || undefined,
        dateTo: submitted?.toDate || undefined,
        minPrice: submitted?.minPrice ? Number(submitted.minPrice) : undefined,
        maxPrice: submitted?.maxPrice ? Number(submitted.maxPrice) : undefined,
      }),
  });

  function update(field: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function searchRides(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { ...filters, address: filters.address.trim() };
    if (
      submitted &&
      Object.keys(next).every((field) => next[field as keyof Filters] === submitted[field as keyof Filters])
    ) {
      void results.refetch();
    } else {
      setSubmitted(next);
    }
  }

  function clear() {
    setFilters(emptyFilters);
    setSubmitted(null);
  }

  const publicTrips: PublicDriverTrip[] = publicTripsQuery.data ?? [];
  const rides: Ride[] = results.data?.data ?? [];
  const reversedFare =
    filters.minPrice !== '' && filters.maxPrice !== '' && Number(filters.minPrice) > Number(filters.maxPrice);

  return (
    <section className="journey-workspace" aria-labelledby="ride-search-title">
      <header className="journey-heading">
        <h1 id="ride-search-title">{t('journey.searchTitle')}</h1>
        <p>Haydovchilarning tayyor shaharlararo reyslarini toping yoki safarlaringizni qidiring.</p>
      </header>

      {/* Mode Switcher Tabs */}
      <div className="flex gap-2 p-1.5 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)] max-w-md">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            setActiveTab('trips');
          }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'trips'
              ? 'bg-[var(--accent)] text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          🚘 Tayyor reyslar
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            setActiveTab('rides');
          }}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'rides'
              ? 'bg-[var(--accent)] text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          📋 Mening safarlarim
        </button>
      </div>

      {activeTab === 'trips' ? (
        <div className="journey-trip-grid">
          {/* Public Trips Filter Card */}
          <div className="journey-card driver-filter-card space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="planner-field">
                <span>Qaysi shahardan</span>
                <select value={originCity} onChange={(e) => setOriginCity(e.target.value)}>
                  <option value="">Barcha shaharlar</option>
                  {UZBEKISTAN_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>

              <label className="planner-field">
                <span>Qaysi shaharga</span>
                <select value={destinationCity} onChange={(e) => setDestinationCity(e.target.value)}>
                  <option value="">Barcha shaharlar</option>
                  {UZBEKISTAN_CITIES.map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="planner-field">
                <span>Sana</span>
                <input type="date" value={tripDate} onChange={(e) => setTripDate(e.target.value)} />
              </label>

              <label className="planner-field">
                <span>O&apos;rinlar soni</span>
                <select value={seatsNeeded} onChange={(e) => setSeatsNeeded(Number(e.target.value))}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} ta o&apos;rin
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] cursor-pointer text-xs font-semibold">
              <span>👩 Faqat ayol haydovchi / hamrohlar</span>
              <input
                type="checkbox"
                checked={femaleOnly}
                onChange={(e) => setFemaleOnly(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            {(originCity || destinationCity || tripDate || seatsNeeded > 1 || femaleOnly) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setOriginCity('');
                  setDestinationCity('');
                  setTripDate('');
                  setSeatsNeeded(1);
                  setFemaleOnly(false);
                }}
              >
                Filtrlarni tozalash
              </Button>
            )}
          </div>

          {/* Public Trips List */}
          <div className="space-y-3">
            {publicTripsQuery.isLoading ? (
              <SkeletonCard count={3} />
            ) : publicTripsQuery.isError ? (
              <div className="journey-card journey-empty" role="alert">
                <p>{t('ridesUx.loadError')}</p>
                <Button type="button" variant="secondary" onClick={() => void publicTripsQuery.refetch()}>
                  {t('ridesUx.retry')}
                </Button>
              </div>
            ) : publicTrips.length === 0 ? (
              <div className="journey-card journey-empty">
                <Car size={28} aria-hidden="true" />
                <h3>Hozircha mos tayyor reyslar yo&apos;q</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Boshqa shahar tanlang yoki bosh sahifadan o&apos;zingiz buyurtma qoldiring.
                </p>
                <Button type="button" variant="primary" size="sm" onClick={() => navigate('/home')}>
                  Buyurtma yaratish
                </Button>
              </div>
            ) : (
              publicTrips.map((trip) => {
                const totalFare = trip.pricePerSeat * seatsNeeded;
                const driverName = trip.driver
                  ? `${trip.driver.firstName || ''} ${trip.driver.lastName || ''}`.trim() || 'Haydovchi'
                  : 'Haydovchi';
                return (
                  <article
                    key={trip._id}
                    className="journey-card p-4 space-y-3 border border-[var(--border)] rounded-2xl bg-[var(--surface-1)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base text-[var(--text-primary)]">
                          {trip.originCity} → {trip.destinationCity}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] flex items-center gap-1.5 mt-1">
                          <Clock size={13} className="text-[var(--accent)]" />
                          {new Date(trip.departureTime).toLocaleString('uz-UZ', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-black text-[var(--accent)] leading-none">
                          {trip.pricePerSeat.toLocaleString()}
                        </p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">so&apos;m / 1 o&apos;rin</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] pt-2 border-t border-[var(--border)]">
                      <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1">
                        {driverName}
                        {trip.driverProfile?.isApproved && (
                          <BadgeCheck size={14} className="text-emerald-500" />
                        )}
                      </span>
                      {trip.driverProfile?.rating != null && (
                        <span className="flex items-center gap-0.5 text-amber-500 font-bold">
                          <Star size={12} className="fill-amber-500" />
                          {trip.driverProfile.rating.toFixed(1)}
                        </span>
                      )}
                      {trip.driverProfile?.carBrand && (
                        <span className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] text-[11px] font-medium">
                          {trip.driverProfile.carBrand} · {trip.driverProfile.carColor}
                        </span>
                      )}
                      <span className="ml-auto flex items-center gap-1 font-bold text-emerald-500">
                        <Users size={13} /> {trip.availableSeats} bo&apos;sh joy
                      </span>
                    </div>

                    {trip.notes && (
                      <p className="text-xs text-[var(--text-secondary)] bg-[var(--surface-2)] px-3 py-2 rounded-xl">
                        {trip.notes}
                      </p>
                    )}

                    <Button
                      type="button"
                      variant="primary"
                      fullWidth
                      loading={bookTripMutation.isPending}
                      onClick={() => bookTripMutation.mutate({ tripId: trip._id, seats: seatsNeeded })}
                    >
                      Joy band qilish ({seatsNeeded} o&apos;rin · {totalFare.toLocaleString()} so&apos;m)
                    </Button>
                  </article>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="journey-trip-grid">
          <form className="journey-card driver-filter-card" onSubmit={searchRides}>
            <label className="driver-search-field">
              <Search size={20} aria-hidden="true" />
              <input
                type="search"
                aria-label={t('journey.searchAddress')}
                placeholder={t('journey.searchAddress')}
                value={filters.address}
                onChange={(event) => update('address', event.target.value)}
              />
            </label>
            <div className="planner-popular">
              <h3>{t('journey.popularCities')}</h3>
              <div className="planner-chips">
                {UZBEKISTAN_CITIES.map((city) => (
                  <button
                    key={city}
                    type="button"
                    aria-pressed={filters.address === city}
                    onClick={() => update('address', filters.address === city ? '' : city)}
                  >
                    {city}
                  </button>
                ))}
              </div>
            </div>
            <details className="planner-options">
              <summary>
                <SlidersHorizontal size={18} aria-hidden="true" />
                <span>{t('ridesUx.filter')}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <div className="driver-filter-fields planner-options-body">
                <label className="planner-field">
                  <span>{t('journey.minPrice')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={filters.minPrice}
                    onChange={(event) => update('minPrice', event.target.value)}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('journey.maxPrice')}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={filters.maxPrice}
                    onChange={(event) => update('maxPrice', event.target.value)}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('journey.fromDate')}</span>
                  <input
                    type="date"
                    max={filters.toDate || undefined}
                    value={filters.fromDate}
                    onChange={(event) => update('fromDate', event.target.value)}
                  />
                </label>
                <label className="planner-field">
                  <span>{t('journey.toDate')}</span>
                  <input
                    type="date"
                    min={filters.fromDate || undefined}
                    value={filters.toDate}
                    onChange={(event) => update('toDate', event.target.value)}
                  />
                </label>
                {reversedFare && (
                  <p role="alert" className="planner-feedback">
                    {t('journey.fareError')}
                  </p>
                )}
              </div>
            </details>
            <div className="journey-action-row">
              <Button type="submit" className="journey-primary" disabled={reversedFare} loading={results.isFetching}>
                {t('common.search')}
              </Button>
              {submitted && (
                <Button type="button" variant="secondary" onClick={clear}>
                  {t('journey.clearFilters')}
                </Button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {results.isFetching ? (
              <SkeletonCard count={3} />
            ) : results.isError ? (
              <div className="journey-card journey-empty" role="alert">
                <p>{t('ridesUx.loadError')}</p>
                <Button type="button" variant="secondary" onClick={() => void results.refetch()}>
                  {t('ridesUx.retry')}
                </Button>
              </div>
            ) : submitted === null ? (
              <div className="journey-card journey-empty">
                <Search size={28} aria-hidden="true" />
                <p>{t('journey.searchPrompt')}</p>
              </div>
            ) : rides.length === 0 ? (
              <div className="journey-card journey-empty">
                <p>{t('journey.noMatches')}</p>
              </div>
            ) : (
              rides.map((ride) => (
                <article key={ride._id} className="journey-card driver-request">
                  <header className="journey-card-head">
                    <strong>
                      {t('ridesUx.fare', { fare: ride.proposedPrice.toLocaleString(i18n.language) })}
                    </strong>
                    <span className="journey-status">{t('ridesUx.status.' + ride.status)}</span>
                  </header>
                  <RouteLegs start={ride.startPoint.address} end={ride.endPoint.address} />
                  <footer className="journey-ride-foot text-xs text-[var(--text-secondary)]">
                    <span className="flex items-center gap-1">
                      <Calendar size={14} />
                      {new Date(ride.createdAt).toLocaleDateString(i18n.language)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={14} />
                      {ride.passengerCount}
                    </span>
                  </footer>
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
