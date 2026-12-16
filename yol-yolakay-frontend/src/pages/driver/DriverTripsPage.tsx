import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Banknote,
  CalendarClock,
  Car,
  MapPin,
  Navigation,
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
import Loader from '../../components/common/Loader';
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

  const {
    data: matchData,
    isLoading: matchesLoading,
    isError: matchesError,
  } = useQuery({
    queryKey: ['driverTripMatches', selectedTripId],
    queryFn: () => driverTripApi.getMatches(selectedTripId!),
    enabled: !!selectedTripId,
  });

  useEffect(() => {
    if (driverProfile) setAvailableSeats(String(driverProfile.totalSeats));
  }, [driverProfile]);

  const createMutation = useMutation({
    mutationFn: driverTripApi.create,
    onSuccess: (trip) => {
      queryClient.invalidateQueries({ queryKey: ['driverTrips'] });
      setSelectedTripId(trip._id);
      showToast("Yo'nalish joylandi", 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, "Yo'nalish joylanmadi"), 'error'),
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

        <Button type="submit" variant="primary" className="w-full" loading={createMutation.isPending} leftIcon={<Route size={18} />}>
          Yo'nalishni joylash
        </Button>
      </form>

      <section>
        <h2 className="mb-3 text-lg font-bold">Faol safarlar</h2>
        {isLoading ? (
          <Loader />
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

                <Button
                  type="button"
                  variant={selectedTripId === trip._id ? 'primary' : 'secondary'}
                  className="mt-3 w-full"
                  onClick={() => setSelectedTripId(trip._id)}
                  disabled={trip.status !== 'scheduled'}
                  leftIcon={<Search size={16} />}
                >
                  {trip.status === 'scheduled' ? "Mos yo'lovchilar" : 'Joy qolmagan'}
                </Button>
              </article>
            ))}
          </div>
        )}
      </section>

      {selectedTripId && (
        <section className="border-t border-[var(--border)] pt-5">
          <h2 className="mb-3 text-lg font-bold">Mos yo'lovchilar</h2>
          {matchesLoading ? (
            <Loader />
          ) : matchesError ? (
            <p className="py-8 text-center text-sm text-rose-500">Mos buyurtmalar yuklanmadi</p>
          ) : matchingRides.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--text-secondary)]">Hozircha shu yo'nalishda buyurtma yo'q</p>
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
                    <strong className="text-emerald-500">{ride.proposedPrice.toLocaleString()} so'm</strong>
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
        </section>
      )}
    </div>
  );
};

export default DriverTripsPage;
