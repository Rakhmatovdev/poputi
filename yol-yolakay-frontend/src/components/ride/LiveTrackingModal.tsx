import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Navigation, Phone, MessageSquare, Car, ShieldCheck, Share2, Clock } from 'lucide-react';
import MapView from '../map/MapView';
import TripShareModal from './TripShareModal';
import { useSocket } from '../../context/SocketContext';
import { calculateDistanceKm, estimateDriveDuration } from '../../utils/distance';
import type { Ride, Coordinates } from '../../types';

interface LiveTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  ride: Ride;
  onOpenChat: () => void;
}

function toCoords(raw?: { coordinates?: [number, number] } | null): Coordinates | null {
  const c = raw?.coordinates;
  if (!Array.isArray(c) || c.length !== 2 || (c[0] === 0 && c[1] === 0)) return null;
  return { lat: c[1], lng: c[0] };
}

export const LiveTrackingModal: React.FC<LiveTrackingModalProps> = ({
  isOpen,
  onClose,
  ride,
  onOpenChat,
}) => {
  const { socket } = useSocket();
  const [driverLocation, setDriverLocation] = useState<Coordinates | null>(() => toCoords(ride.driverLocation));
  const [isShareOpen, setIsShareOpen] = useState(false);

  useEffect(() => {
    const initial = toCoords(ride.driverLocation);
    if (initial) {
      setDriverLocation((prev) => prev || initial);
    }
  }, [ride.driverLocation]);

  const startCoords: Coordinates = {
    lat: ride.startPoint.location.coordinates[1],
    lng: ride.startPoint.location.coordinates[0],
  };

  const endCoords: Coordinates = {
    lat: ride.endPoint.location.coordinates[1],
    lng: ride.endPoint.location.coordinates[0],
  };

  useEffect(() => {
    if (!isOpen || !socket) return;

    socket.emit('ride:join', { rideId: ride._id });

    const handleLocationUpdate = (data: {
      lat: number;
      lng: number;
      driverId: string;
      timestamp?: number;
    }) => {
      if (data.lat && data.lng) {
        setDriverLocation({ lat: data.lat, lng: data.lng });
      }
    };

    socket.on('driver:location', handleLocationUpdate);

    return () => {
      socket.off('driver:location', handleLocationUpdate);
    };
  }, [isOpen, socket, ride._id]);

  if (!isOpen) return null;

  const driverUser = ride.acceptedOffer?.driver;
  const driverName = driverUser
    ? `${driverUser.firstName || ''} ${driverUser.lastName || ''}`.trim() || 'Haydovchi'
    : 'Haydovchi';
  const driverPhone = driverUser?.phoneNumber || '';
  const targetPoint = ride.status === 'in_progress' ? endCoords : startCoords;
  const remainingKm = driverLocation
    ? calculateDistanceKm(driverLocation, targetPoint)
    : ride.status === 'in_progress'
      ? calculateDistanceKm(startCoords, endCoords)
      : null;
  const remainingEta = remainingKm !== null ? estimateDriveDuration(remainingKm) : null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ type: 'spring', damping: 25 }}
          className="w-full max-w-2xl h-[90vh] sm:h-[680px] bg-[var(--surface-1)] border border-[var(--border)] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 bg-[var(--surface-2)] border-b border-[var(--border)] flex items-center justify-between z-10">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <Navigation size={20} className="animate-pulse" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[var(--text-primary)] flex items-center gap-2">
                  <span>Jonli Kuzatuv</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-bold uppercase">
                    {ride.status === 'in_progress' ? 'Yo\'lda' : 'Qabul qilindi'}
                  </span>
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {ride.originCity || 'Toshkent'} → {ride.destinationCity || 'Borish manzil'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className="p-2 rounded-xl bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors flex items-center gap-1.5 text-xs font-bold"
              >
                <Share2 size={16} />
                <span className="hidden sm:inline">Ulashing</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--border)] transition-colors"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Map View */}
          <div className="flex-1 relative">
            <MapView
              startLocation={startCoords}
              endLocation={endCoords}
              driverLocation={driverLocation || undefined}
              driverTarget={ride.status === 'in_progress' ? 'end' : 'start'}
              center={driverLocation || startCoords}
              zoom={14}
              height="100%"
            />

            {/* Floating Live Badge + ETA */}
            <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <div className="bg-slate-900/85 backdrop-blur-md text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 border border-white/10 shadow-lg">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Real-vaqt rejimida kuzatuv</span>
              </div>
              {remainingKm !== null && remainingEta && (
                <div className="bg-slate-900/85 backdrop-blur-md text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border border-emerald-400/30 shadow-lg">
                  <Clock size={13} className="text-emerald-400" />
                  <span>{remainingKm} km · ~{remainingEta}</span>
                </div>
              )}
            </div>
          </div>

          {/* Driver & Trip Info Card */}
          <div className="p-4 bg-[var(--surface-1)] border-t border-[var(--border)] space-y-3 z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[var(--accent)]/20 text-[var(--accent)] flex items-center justify-center font-bold text-lg border border-[var(--border)]">
                  <Car size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-sm flex items-center gap-1.5">
                    <span>{driverName}</span>
                    <ShieldCheck size={16} className="text-emerald-500" />
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {ride.acceptedOffer?.carInfo
                      ? `${ride.acceptedOffer.carInfo.color} ${ride.acceptedOffer.carInfo.brand} • ${ride.acceptedOffer.carInfo.number}`
                      : 'Kuzatilayotgan haydovchi'}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-xs text-[var(--text-secondary)]">Kelishilgan narx</p>
                <p className="text-lg font-bold text-emerald-500">
                  {(ride.acceptedOffer?.offeredPrice || ride.proposedPrice).toLocaleString()} so'm
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 font-bold text-xs hover:bg-amber-500/25 transition-all min-h-[48px]"
              >
                <Share2 size={16} />
                <span>Ulashing</span>
              </button>

              {driverPhone ? (
                <a
                  href={`tel:${driverPhone}`}
                  className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors min-h-[48px]"
                >
                  <Phone size={16} />
                  <span>Qo'ng'iroq</span>
                </a>
              ) : (
                <button
                  disabled
                  className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-slate-700 text-slate-400 font-bold text-xs min-h-[48px]"
                >
                  <Phone size={16} />
                  <span>Telefon</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChat();
                }}
                className="flex items-center justify-center gap-1.5 py-3 px-3 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--text-primary)] font-bold text-xs transition-opacity min-h-[48px]"
              >
                <MessageSquare size={16} />
                <span>Chat</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      {isShareOpen && (
        <TripShareModal
          isOpen={isShareOpen}
          onClose={() => setIsShareOpen(false)}
          ride={ride}
        />
      )}
    </AnimatePresence>
  );
};

export default LiveTrackingModal;
