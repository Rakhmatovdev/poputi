import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Navigation, MapPin, Car, Users } from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import { driverApi } from '../../api/driverApi';
import { driverTripApi } from '../../api/driverTripApi';
import { offerApi } from '../../api/offerApi';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { InlineLoader } from '../../components/common/Loader';
import { useToast } from '../../components/common/useToast';

const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

const SendOfferPage: React.FC = () => {
  const { t } = useTranslation();
  const { rideId } = useParams<{ rideId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const driverTripId = searchParams.get('tripId');

  const [offeredPrice, setOfferedPrice] = useState('');
  const [availableSeats, setAvailableSeats] = useState('');
  const [message, setMessage] = useState('');

  const { data: ride, isLoading } = useQuery({
    queryKey: ['driverRideDetails', rideId],
    queryFn: () => rideApi.getDriverRide(rideId!),
    enabled: Boolean(rideId),
  });

  const { data: driverProfile, isLoading: profileLoading } = useQuery({
    queryKey: ['driverProfile'],
    queryFn: driverApi.getMyProfile,
  });

  const { data: driverTrips = [] } = useQuery({
    queryKey: ['driverTrips'],
    queryFn: driverTripApi.getMyTrips,
    enabled: !!driverTripId,
  });
  const selectedTrip = driverTrips.find((trip) => trip._id === driverTripId);

  useEffect(() => {
    if (ride) setOfferedPrice(ride.proposedPrice.toString());
  }, [ride]);

  useEffect(() => {
    const seatLimit = selectedTrip?.availableSeats || driverProfile?.totalSeats;
    if (seatLimit) setAvailableSeats(seatLimit.toString());
  }, [driverProfile, selectedTrip]);

  useEffect(() => {
    if (selectedTrip && ride) {
      setOfferedPrice(String(selectedTrip.pricePerSeat * ride.passengerCount));
    }
  }, [ride, selectedTrip]);

  const sendOfferMutation = useMutation({
    mutationFn: offerApi.createOffer,
    onSuccess: () => {
      showToast('Taklif muvaffaqiyatli yuborildi', 'success');
      navigate('/driver');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Taklif yuborilmadi'), 'error'),
  });

  if (isLoading || profileLoading) return <InlineLoader className="min-h-[50vh]" label={t('common.loading')} />;
  if (!ride || !['pending', 'offered'].includes(ride.status)) {
    return (
      <div className="journey-card journey-empty" role="alert">
        <p>{t('ridesUx.loadError')}</p>
        <Button type="button" variant="secondary" onClick={() => navigate('/driver')}>{t('ridesUx.backToRequests')}</Button>
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(offeredPrice);
    const seats = Number(availableSeats);

    if (!Number.isFinite(price) || price < 1000) {
      showToast("Narx kamida 1 000 so'm bo'lishi kerak", 'error');
      return;
    }

    if (
      !Number.isInteger(seats) ||
      seats < ride.passengerCount ||
      seats > (selectedTrip?.availableSeats || driverProfile?.totalSeats || 0)
    ) {
      showToast("Bo'sh joy yo'lovchilar soniga yetishi va mashina sig'imidan oshmasligi kerak", 'error');
      return;
    }

    sendOfferMutation.mutate({
      rideId: ride._id,
      offeredPrice: price,
      availableSeats: seats,
      message: message.trim() || undefined,
      driverTripId: driverTripId || undefined,
    });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">{t('driver.offer.title')}</h2>

      <div className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
        <div className="space-y-3">
          <div className="flex items-start gap-2.5">
            <Navigation size={16} className="text-[var(--success)] mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">{t('home.startPoint')}</p>
              <p className="text-xs font-semibold truncate">{ride.startPoint.address || t('ridesUx.addressAfterAcceptance')}</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <MapPin size={16} className="text-rose-500 mt-0.5" />
            <div className="min-w-0">
              <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">{t('home.endPoint')}</p>
              <p className="text-xs font-semibold truncate">{ride.endPoint.address || t('ridesUx.addressAfterAcceptance')}</p>
            </div>
          </div>
        </div>

        <div className="flex justify-between items-center pt-3 border-t border-[var(--border)] mt-3">
          <div>
            <span className="block text-xs text-[var(--text-secondary)]">Yo'lovchi taklifi:</span>
            <span className="block text-[10px] text-[var(--text-secondary)]">
              {ride.dropoffType === 'exact_address' ? '🏠 Aniq manzilgacha' : '🏙️ Shahar markazigacha'}
              {' · '}
              {ride.rideType === 'parcel' ? '📦 Pochta' : `${ride.passengerCount} yo'lovchi`}
            </span>
          </div>
          <span className="text-sm font-bold text-emerald-500">{ride.proposedPrice.toLocaleString()} so'm</span>
        </div>
        {(ride.scheduledAt || (ride.amenities && Object.values(ride.amenities).some(Boolean)) || (ride.rideType === 'parcel' && ride.parcelDetails?.description)) && (
          <div className="flex flex-wrap gap-1.5 pt-2.5 mt-2.5 border-t border-[var(--border)]/60 text-[10px] font-bold">
            {ride.scheduledAt && (
              <span className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)]">
                📅 {new Date(ride.scheduledAt).toLocaleString('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            {ride.rideType === 'parcel' && ride.parcelDetails?.description && (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-500">
                📦 {ride.parcelDetails.description}
                {ride.parcelDetails.weightKg ? ` (${ride.parcelDetails.weightKg} kg)` : ''}
              </span>
            )}
            {ride.amenities?.femaleOnly && (
              <span className="px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-400">👩 Faqat ayollar</span>
            )}
            {ride.amenities?.ac && (
              <span className="px-2 py-0.5 rounded-md bg-[var(--accent)]/10 border border-[var(--accent)]/25 text-[var(--accent)]">❄️ AC</span>
            )}
            {ride.amenities?.luggage && (
              <span className="px-2 py-0.5 rounded-md bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)]">🧳 Yukxona</span>
            )}
          </div>
        )}
      </div>

      {selectedTrip && (
        <div className="border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm">
          <strong>{selectedTrip.originCity} → {selectedTrip.destinationCity}</strong>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {new Date(selectedTrip.departureTime).toLocaleString('uz-UZ')} · {selectedTrip.availableSeats} joy
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-md space-y-4 glass">
        <div className="flex items-center gap-3 rounded-lg bg-[var(--surface-2)] p-3">
          <Car size={18} className="shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">
              {driverProfile?.carBrand} {driverProfile?.carYear ? '· ' + driverProfile.carYear : ''}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">
              {driverProfile?.carNumber} · {driverProfile?.carColor}
            </p>
          </div>
          <span className="flex items-center gap-1 text-xs font-semibold">
            <Users size={14} />
            {driverProfile?.totalSeats}
          </span>
        </div>
        <div>
          <Input label={t('driver.offer.yourPrice')} type="number" min="1000" step="1000" value={offeredPrice} onChange={(e) => setOfferedPrice(e.target.value)} required />
          {/* inDrive style counter-bid chips */}
          <div className="flex gap-1.5 flex-wrap mt-2">
            <button
              type="button"
              onClick={() => setOfferedPrice(ride.proposedPrice.toString())}
              className="text-[10px] font-bold px-2.5 py-1 rounded-lg border bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
            >
              Asl narx ({ride.proposedPrice / 1000}k)
            </button>
            {[5000, 10000, 20000].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => setOfferedPrice((prev) => String((Number(prev) || ride.proposedPrice) + delta))}
                className="text-[10px] font-bold px-2.5 py-1 rounded-lg border bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 transition-all"
              >
                +{delta / 1000}k so'm
              </button>
            ))}
          </div>
        </div>
        <Input
          label={t('driver.offer.availableSeats')}
          type="number"
          value={availableSeats}
          onChange={(e) => setAvailableSeats(e.target.value)}
          min={String(ride.passengerCount)}
          max={String(selectedTrip?.availableSeats || driverProfile?.totalSeats || 8)}
          required
        />
        <Input label="Yo'lovchiga izoh" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Masalan: 20 daqiqada yetib boraman" />
        <Button type="submit" variant="primary" className="w-full py-3 rounded-xl font-bold mt-2" loading={sendOfferMutation.isPending}>
          {t('driver.offer.send')}
        </Button>
      </form>
    </div>
  );
};

export default SendOfferPage;

