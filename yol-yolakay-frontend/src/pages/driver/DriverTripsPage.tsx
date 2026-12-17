import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  CalendarClock,
  Car,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  Route,
  Search,
  Users,
  X,
} from 'lucide-react';
import { driverTripApi } from '../../api/driverTripApi';
import { driverApi } from '../../api/driverApi';
import { UZBEKISTAN_CITIES } from '../../constants/cities';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { InlineLoader } from '../../components/common/Loader';
import SkeletonCard from '../../components/common/SkeletonCard';
import { useToast } from '../../components/common/useToast';
import { useConfirm } from '../../components/common/useConfirm';

const getErrorMessage = (err: unknown, fallback: string) =>
  (err as any)?.response?.data?.message || fallback;

function defaultDepartureTime() {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  date.setMinutes(Math.ceil(date.getMinutes() / 15) * 15, 0, 0);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

const DriverTripsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  const [originCity, setOriginCity] = useState('Toshkent');
  const [destinationCity, setDestinationCity] = useState('Samarqand');
  const [departureTime, setDepartureTime] = useState(defaultDepartureTime);
  const [availableSeats, setAvailableSeats] = useState('4');
  const [pricePerSeat, setPricePerSeat] = useState('55000');
  const [exactAddressAvailable, setExactAddressAvailable] = useState(false);
  const [femaleOnly, setFemaleOnly] = useState(false);
  const [recurringEnabled, setRecurringEnabled] = useState(false);
  const [recurringDays, setRecurringDays] = useState<number[]>([1, 3, 5]);
  const [notes, setNotes] = useState('');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);

  const { data: driverProfile } = useQuery({
    queryKey: ['driverProfile'],
    queryFn: driverApi.getMyProfile,
  });

  const {
    data: trips = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['driverTrips'],
    queryFn: driverTripApi.getMyTrips,
  });

  const selectedTrip = trips.find((t) => t._id === selectedTripId) || null;

  const {
    data: bookingsData,
    isLoading: bookingsLoading,
  } = useQuery({
    queryKey: ['driverTripBookings', selectedTripId],
    queryFn: () => driverTripApi.getBookings(selectedTripId!),
    enabled: !!selectedTripId,
  });

  const {
    data: matchData,
    isLoading: matchesLoading,
    isError: matchesError,
  } = useQuery({
    queryKey: ['driverTripMatches', selectedTripId],
    queryFn: () => driverTripApi.getMatches(selectedTripId!),
    enabled: !!selectedTripId && selectedTrip?.status === 'scheduled',
  });

  useEffect(() => {
    if (driverProfile) setAvailableSeats(String(driverProfile.totalSeats));
  }, [driverProfile]);

  const createMutation = useMutation({
    mutationFn: driverTripApi.create,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['driverTrips'] });
      setSelectedTripId(res.trip._id);
      const count = res.createdCount ?? 1;
      showToast(count > 1 ? `${count} ta takroriy reys joylandi` : "Yo'nalish joylandi", 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, "Yo'nalish joylanmadi"), 'error'),
  });

  const completeMutation = useMutation({
    mutationFn: driverTripApi.complete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driverTrips'] });
      setSelectedTripId(null);
      showToast('Reys muvaffaqiyatli yakunlandi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Reysni yakunlab bo‘lmadi'), 'error'),
  });

  const cancelMutation = useMutation({
    mutationFn: driverTripApi.cancel,
    onSuccess: (_, tripId) => {
      if (selectedTripId === tripId) setSelectedTripId(null);
      queryClient.invalidateQueries({ queryKey: ['driverTrips'] });
      showToast("Yo'nalish bekor qilindi", 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, "Yo'nalish bekor qilinmadi"), 'error'),
  });

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();

    if (originCity === destinationCity) {
      showToast("Jo'nash va borish shahri bir xil bo'lishi mumkin emas", 'error');
      return;
    }

    const seats = Number(availableSeats);
    const price = Number(pricePerSeat);

    if (!departureTime || !Number.isInteger(seats) || seats < 1 || !Number.isFinite(price) || price < 1000) {
      showToast("Vaqt, bo'sh joy va narxni to'g'ri kiriting", 'error');
      return;
    }

    createMutation.mutate({
      originCity,
      destinationCity,
      departureTime: new Date(departureTime).toISOString(),
      availableSeats: seats,
      pricePerSeat: price,
      exactAddressAvailable,
      notes: notes.trim() || undefined,
      amenities: { femaleOnly },
      recurrence: recurringEnabled && recurringDays.length > 0
        ? { enabled: true, daysOfWeek: recurringDays }
        : undefined,
    });
  };

  const handleCancel = async (tripId: string) => {
    const confirmed = await confirm({
      title: "Yo'nalishni bekor qilish",
      message: "Ushbu rejalashtirilgan safarni bekor qilmoqchimisiz?",
      confirmLabel: 'Bekor qilish',
      variant: 'danger',
    });
    if (confirmed) cancelMutation.mutate(tripId);
  };

  const matchingRides = matchData?.rides ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-bold">Mening yo'nalishlarim</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Qayerga ketayotganingizni joylang va yo'lingizdagi yo'lovchilarni toping.
        </p>
      </header>

      <form onSubmit={handleCreate} className="space-y-4 border-y border-[var(--border)] bg-[var(--surface-1)] py-5 sm:border sm:p-5">
        {/* Quick Route Templates */}
        <div className="space-y-1.5">
          <p className="text-xs font-bold text-[var(--text-secondary)] uppercase">Tezkor yo'nalishlar</p>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {[
              { from: 'Toshkent', to: 'Samarqand', price: '60000' },
              { from: 'Toshkent', to: 'Farg\'ona', price: '70000' },
              { from: 'Toshkent', to: 'Namangan', price: '65000' },
              { from: 'Buxoro', to: 'Toshkent', price: '80000' },
              { from: 'Andijon', to: 'Toshkent', price: '75000' },
            ].map((tmpl, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setOriginCity(tmpl.from);
                  setDestinationCity(tmpl.to);
                  setPricePerSeat(tmpl.price);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition-all ${
                  originCity === tmpl.from && destinationCity === tmpl.to
                    ? 'bg-[var(--accent)] text-white border-[var(--accent)] shadow-sm'
                    : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/40'
                }`}
              >
                {tmpl.from} → {tmpl.to}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            Qaysi shahardan
            <select className="input-base" value={originCity} onChange={(event) => setOriginCity(event.target.value)}>
              {UZBEKISTAN_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--text-secondary)]">
            Qaysi shaharga
            <select className="input-base" value={destinationCity} onChange={(event) => setDestinationCity(event.target.value)}>
              {UZBEKISTAN_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Jo'nash vaqti"
            type="datetime-local"
            value={departureTime}
            onChange={(event) => setDepartureTime(event.target.value)}
            required
          />
          <Input
            label="Bo'sh joy"
            type="number"
            min="1"
            max={String(driverProfile?.totalSeats || 8)}
            value={availableSeats}
            onChange={(event) => setAvailableSeats(event.target.value)}
            required
          />
          <Input
            label="Bir kishi narxi"
            type="number"
            min="1000"
            step="1000"
            value={pricePerSeat}
            onChange={(event) => setPricePerSeat(event.target.value)}
            required
          />
        </div>

        <Input
          label="Izoh"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Masalan: 18:00 da Chilonzordan chiqaman"
        />

        <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
          <span>
            <strong className="block text-sm">Aniq manzilgacha olib boraman</strong>
            <small className="text-[var(--text-secondary)]">Shahar ichida qo'shimcha kelishuv mumkin</small>
          </span>
          <input
            type="checkbox"
            checked={exactAddressAvailable}
            onChange={(event) => setExactAddressAvailable(event.target.checked)}
            className="h-5 w-5 accent-amber-500"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
            <span className="text-sm font-medium">👩 Faqat ayollar uchun</span>
            <input
              type="checkbox"
              checked={femaleOnly}
              onChange={(e) => setFemaleOnly(e.target.checked)}
              className="h-5 w-5 accent-amber-500"
            />
          </label>
          <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
            <span className="text-sm font-medium">🔁 Haftalik takroriy reys</span>
            <input
              type="checkbox"
              checked={recurringEnabled}
              onChange={(e) => setRecurringEnabled(e.target.checked)}
              className="h-5 w-5 accent-amber-500"
            />
          </label>
        </div>

        {recurringEnabled && (
          <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
            <span className="text-xs font-semibold text-[var(--text-secondary)] mr-1">Kunlar:</span>
            {[
              { id: 1, label: 'Du' },
              { id: 2, label: 'Se' },
              { id: 3, label: 'Ch' },
              { id: 4, label: 'Pa' },
              { id: 5, label: 'Ju' },
              { id: 6, label: 'Sh' },
              { id: 0, label: 'Ya' },
            ].map((day) => {
              const active = recurringDays.includes(day.id);
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() =>
                    setRecurringDays((curr) =>
                      curr.includes(day.id) ? curr.filter((d) => d !== day.id) : [...curr, day.id]
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                    active
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'bg-[var(--surface-1)] text-[var(--text-secondary)] border-[var(--border)]'
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        )}

        <Button type="submit" variant="primary" className="w-full" loading={createMutation.isPending} leftIcon={<Route size={18} />}>
          Yo'nalishni joylash
        </Button>
      </form>

      <section>
        <h2 className="mb-3 text-lg font-bold">Faol safarlar</h2>
        {isLoading ? (
          <SkeletonCard variant="trip" count={2} className="grid gap-3 sm:grid-cols-2" />
        ) : isError ? (
          <p className="py-8 text-center text-sm text-rose-500">Yo'nalishlar yuklanmadi</p>
        ) : trips.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--text-secondary)]">Hozircha faol yo'nalish yo'q</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {trips.map((trip) => (
              <article key={trip._id} className="border border-[var(--border)] bg-[var(--surface-1)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-bold">{trip.originCity} → {trip.destinationCity}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                      <CalendarClock size={14} />
                      {new Date(trip.departureTime).toLocaleString('uz-UZ')}
                    </p>
                  </div>
                  {trip.status === 'scheduled' && (
                    <button
                      type="button"
                      onClick={() => handleCancel(trip._id)}
                      disabled={cancelMutation.isPending}
                      className="p-1.5 text-rose-500 hover:bg-rose-500/10 disabled:opacity-50"
                      aria-label="Yo'nalishni bekor qilish"
                    >
                      <X size={17} />
                    </button>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3 text-xs">
                  <span className="flex items-center gap-1.5"><Users size={14} /> {trip.availableSeats} joy</span>
                  <span className="flex items-center justify-end gap-1.5 font-bold text-emerald-500">
                    <Banknote size={14} /> {trip.pricePerSeat.toLocaleString()} so'm
                  </span>
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)]">
                  {trip.exactAddressAvailable ? 'Aniq manzil mumkin' : 'Shahar markazigacha'}
                </p>
                {(trip.amenities?.femaleOnly || trip.recurrence?.enabled) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {trip.amenities?.femaleOnly && (
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-400 text-[10px] font-bold">
                        👩 Faqat ayollar uchun
                      </span>
                    )}
                    {trip.recurrence?.enabled && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-500 text-[10px] font-bold">
                        🔁 Takroriy
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-col gap-2">
                  <Button
                    type="button"
                    variant={selectedTripId === trip._id ? 'primary' : 'secondary'}
                    className="w-full"
                    onClick={() => setSelectedTripId(trip._id)}
                    leftIcon={<Search size={16} />}
                  >
                    {trip.status === 'scheduled' ? "Yo'lovchilar & Moslar" : "Band qilingan yo'lovchilar"}
                  </Button>
                  {['scheduled', 'full'].includes(trip.status) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      loading={completeMutation.isPending && completeMutation.variables === trip._id}
                      onClick={() => completeMutation.mutate(trip._id)}
                      leftIcon={<CheckCircle2 size={15} />}
                    >
                      Reysni yakunlash
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedTripId && (
        <section className="border-t border-[var(--border)] pt-5 space-y-6">
          {/* Booked Passengers on this Trip */}
          <div>
            <h2 className="mb-3 text-lg font-bold flex items-center justify-between">
              <span>Band qilgan yo&apos;lovchilar</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold">
                {(bookingsData?.bookings ?? []).length}
              </span>
            </h2>
            {bookingsLoading ? (
              <InlineLoader label="Yo'lovchilar yuklanmoqda..." />
            ) : (bookingsData?.bookings ?? []).length === 0 ? (
              <p className="py-4 text-sm text-[var(--text-secondary)]">
                Hali ushbu reysda joy band qilgan yo&apos;lovchilar yo&apos;q.
              </p>
            ) : (
              <div className="space-y-3">
                {(bookingsData?.bookings ?? []).map((booking) => {
                  const p = booking.ride?.passenger;
                  const pName = [p?.firstName, p?.lastName].filter(Boolean).join(' ') || "Yo'lovchi";
                  return (
                    <article key={booking.offerId} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-[var(--text-primary)]">{pName}</p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {booking.seats} ta o&apos;rin · {Number(booking.offeredPrice || 0).toLocaleString()} so&apos;m
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--surface-2)] border border-[var(--border)]">
                          {t('ridesUx.status.' + booking.ride?.status)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                        {p?.phoneNumber && (
                          <a
                            href={`tel:${p.phoneNumber}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 text-xs font-bold"
                          >
                            <Phone size={13} /> {p.phoneNumber}
                          </a>
                        )}
                        {['accepted', 'in_progress'].includes(booking.ride?.status) && (
                          <Button
                            type="button"
                            size="sm"
                            variant="primary"
                            onClick={() => navigate(`/driver?ride=${booking.ride._id}`)}
                          >
                            Safarni boshqarish →
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {selectedTrip?.status === 'scheduled' && (
            <div>
              <h2 className="mb-3 text-lg font-bold">Mos yangi so&apos;rovlar</h2>
              {matchesLoading ? (
                <SkeletonCard variant="simple" count={2} />
              ) : matchesError ? (
                <p className="py-8 text-center text-sm text-rose-500">Mos buyurtmalar yuklanmadi</p>
              ) : matchingRides.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-secondary)]">Hozircha shu yo&apos;nalishda yangi buyurtma yo&apos;q</p>
              ) : (
                <div className="space-y-3">
                  {matchingRides.map((ride) => (
                    <article key={ride._id} className="border border-[var(--border)] bg-[var(--surface-1)] p-4">
                      <div className="space-y-2 text-sm">
                        <p className="flex items-start gap-2">
                          <Navigation size={15} className="mt-0.5 shrink-0 text-emerald-500" />
                          <span className="min-w-0 truncate">{ride.startPoint.address || t('ridesUx.addressAfterAcceptance')}</span>
                        </p>
                        <p className="flex items-start gap-2">
                          <MapPin size={15} className="mt-0.5 shrink-0 text-rose-500" />
                          <span className="min-w-0 truncate">{ride.endPoint.address || t('ridesUx.addressAfterAcceptance')}</span>
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-xs">
                        <span className="flex items-center gap-1.5"><Users size={14} /> {ride.passengerCount} kishi</span>
                        <strong className="text-emerald-500">{ride.proposedPrice.toLocaleString()} so&apos;m</strong>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        className="mt-3 w-full"
                        onClick={() => navigate('/driver/offer/' + ride._id + '?tripId=' + selectedTripId)}
                        leftIcon={<Car size={16} />}
                      >
                        Taklif yuborish
                      </Button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default DriverTripsPage;
