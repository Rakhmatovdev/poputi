import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Car, Clock, MapPin, Navigation, RefreshCw, ShieldCheck } from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import MapView from '../../components/map/MapView';
import Loader from '../../components/common/Loader';
import WaitingTimer from '../../components/ride/WaitingTimer';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Haydovchi qidirilmoqda', color: 'text-amber-500 bg-amber-500/10 border-amber-500/30' },
  offered: { label: 'Takliflar kutilmoqda', color: 'text-amber-500 bg-amber-500/10 border-amber-500/30' },
  accepted: { label: 'Haydovchi tayinlandi', color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30' },
  in_progress: { label: "Safar yo'lda (Jonli)", color: 'text-sky-500 bg-sky-500/10 border-sky-500/30' },
  completed: { label: 'Safar yakunlandi', color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30' },
  cancelled: { label: 'Bekor qilingan', color: 'text-rose-500 bg-rose-500/10 border-rose-500/30' },
};

const PublicTrackPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();

  const { data: track, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['publicTrack', token],
    queryFn: () => rideApi.getPublicTrack(token!),
    enabled: Boolean(token),
    refetchInterval: 10000,
    retry: 1,
  });

  if (isLoading) return <Loader />;

  if (isError || !track) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <div className="max-w-sm w-full p-6 rounded-3xl bg-[var(--surface-1)] border border-[var(--border)] space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
            <MapPin size={24} />
          </div>
          <h1 className="font-bold text-lg">Safar havolasi topilmadi</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Havola eskirgan yoki noto&apos;g&apos;ri bo&apos;lishi mumkin.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-full py-3 rounded-xl bg-[var(--accent)] text-white text-xs font-bold"
          >
            Yo&apos;l-Yo&apos;lakay ilovasiga kirish
          </Link>
        </div>
      </div>
    );
  }

  const startCoords = track.startPoint?.location?.coordinates;
  const endCoords = track.endPoint?.location?.coordinates;
  const driverCoords = track.driver?.currentLocation?.coordinates;

  const startLocation =
    Array.isArray(startCoords) && startCoords.length === 2
      ? { lat: startCoords[1], lng: startCoords[0] }
      : undefined;
  const endLocation =
    Array.isArray(endCoords) && endCoords.length === 2
      ? { lat: endCoords[1], lng: endCoords[0] }
      : undefined;
  const driverLocation =
    Array.isArray(driverCoords) && driverCoords.length === 2
      ? { lat: driverCoords[1], lng: driverCoords[0] }
      : undefined;

  const statusMeta = STATUS_LABELS[track.status] || {
    label: track.status,
    color: 'text-[var(--text-secondary)] bg-[var(--surface-2)] border-[var(--border)]',
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <header className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-1)] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[var(--accent)] text-white flex items-center justify-center">
            <Car size={18} />
          </span>
          <div>
            <strong className="block text-sm font-extrabold leading-tight">Yo&apos;l-Yo&apos;lakay</strong>
            <small className="text-[10px] font-bold text-emerald-500 flex items-center gap-1">
              <ShieldCheck size={11} /> Jonli safar kuzatuvi
            </small>
          </div>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusMeta.color}`}>
          {statusMeta.label}
        </span>
      </header>

      <div className="flex-1 min-h-[320px] relative">
        <MapView
          startLocation={startLocation}
          endLocation={endLocation}
          driverLocation={driverLocation}
          center={driverLocation || startLocation || { lat: 41.311081, lng: 69.240562 }}
          zoom={12}
          height="100%"
        />
      </div>

      <section className="p-4 bg-[var(--surface-1)] border-t border-[var(--border)] max-w-lg w-full mx-auto space-y-3">
        {track.status === 'accepted' && track.arrivedAt && (
          <WaitingTimer arrivedAt={track.arrivedAt} />
        )}
        {(track.rideType === 'parcel' || track.scheduledAt) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] font-bold">
              {track.rideType === 'parcel' ? '📦 Pochta jo‘natmasi' : '👥 Yo‘lovchi safari'}
            </span>
            {track.scheduledAt && (
              <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-secondary)] font-semibold">
                📅 {new Date(track.scheduledAt).toLocaleString('uz-UZ', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
        )}
        <div className="space-y-2">
          <div className="flex items-start gap-2.5">
            <Navigation size={15} className="text-emerald-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">Qayerdan</p>
              <p className="text-xs font-semibold truncate">{track.startPoint?.address}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin size={15} className="text-rose-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">Qayerga</p>
              <p className="text-xs font-semibold truncate">{track.endPoint?.address}</p>
            </div>
          </div>
        </div>

        {track.carInfo && (
          <div className="p-3 rounded-2xl bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-bold truncate">
                {track.driver?.firstName || 'Haydovchi'} · {track.carInfo.brand}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">{track.carInfo.color}</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-1)] border border-[var(--border)] font-mono font-bold text-[var(--accent)] shrink-0">
              {track.carInfo.number}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-secondary)]">
          <span className="flex items-center gap-1">
            <Clock size={11} /> Yangilandi: {new Date(track.updatedAt).toLocaleTimeString('uz-UZ')} (har 10s)
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-primary)] font-bold hover:border-[var(--accent)]/40 disabled:opacity-50"
          >
            <RefreshCw size={11} className={isFetching ? 'animate-spin' : ''} />
            Yangilash
          </button>
        </div>
      </section>
    </div>
  );
};

export default PublicTrackPage;
