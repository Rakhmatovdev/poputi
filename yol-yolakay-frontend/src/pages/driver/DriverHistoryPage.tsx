import CashPaymentStatus from '../../components/ride/CashPaymentStatus';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin, Navigation, UserRound, TrendingUp, Star, CheckCircle2 } from 'lucide-react';
import { driverApi } from '../../api/driverApi';
import Loader from '../../components/common/Loader';
import Badge from '../../components/common/Badge';

const DriverHistoryPage: React.FC = () => {
  const [page, setPage] = useState(1);

  const { data: historyData, isLoading } = useQuery({
    queryKey: ['driverRideHistory', page],
    queryFn: () => driverApi.getDriverHistory(page),
  });

  if (isLoading) {
    return <Loader />;
  }

  const rides = (historyData as any)?.data || [];
  
  const completedRides = rides.filter((r: any) => r.status === 'completed');
  const totalEarnings = completedRides.reduce((sum: number, r: any) => {
    return sum + (r.cashPayment?.amount || 0);
  }, 0);
  const avgRating = completedRides.length > 0
    ? completedRides.filter((r: any) => r.passengerRating).reduce((sum: number, r: any) => sum + (r.passengerRating || 0), 0) / 
      Math.max(1, completedRides.filter((r: any) => r.passengerRating).length)
    : 0;

  const pagination = (historyData as any)?.pagination || { totalPages: 1, page: 1 };
  const currentPage = pagination.page || page;

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wide text-[var(--success)]">Haydovchi</span>
        <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          Qabul qilingan safarlar tarixi
        </h2>
      </div>

      {/* Earnings Summary */}
      {rides.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-center">
            <TrendingUp size={18} className="text-emerald-400 mx-auto mb-1" />
            <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">Tasdiqlangan naqd to‘lov</p>
            <p className="font-bold text-sm text-emerald-400">{totalEarnings.toLocaleString()}</p>
            <p className="text-[9px] text-[var(--text-secondary)]">so'm</p>
          </div>
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl text-center">
            <CheckCircle2 size={18} className="text-blue-400 mx-auto mb-1" />
            <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">Yakunlangan</p>
            <p className="font-bold text-sm text-blue-400">{completedRides.length}</p>
            <p className="text-[9px] text-[var(--text-secondary)]">safar</p>
          </div>
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-center">
            <Star size={18} className="text-amber-400 mx-auto mb-1" />
            <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">O'rtacha baho</p>
            <p className="font-bold text-sm text-amber-400">
              {avgRating > 0 ? avgRating.toFixed(1) : '—'}
            </p>
            <p className="text-[9px] text-[var(--text-secondary)]">yulduz</p>
          </div>
        </div>
      )}

      {rides.length === 0 ? (
        <div className="text-center py-16 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl">
          <div className="text-4xl mb-3">📭</div>
          <p className="text-sm text-[var(--text-secondary)] font-medium">
            Hali qabul qilingan safarlar yo'q.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {rides.map((ride: any) => {
            const passengerName = [ride.passenger?.firstName, ride.passenger?.lastName]
              .filter(Boolean)
              .join(' ') || 'Yo\'lovchi';
            const acceptedPrice = ride.acceptedOffer?.offeredPrice || ride.proposedPrice;

            return (
              <div key={ride._id} className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
                <div className="flex justify-between items-center mb-3 gap-3">
                  <Badge status={ride.status} />
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-medium">
                    <Calendar size={13} />
                    <span>{new Date(ride.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-3 mb-3 rounded-xl bg-[var(--surface-2)]">
                  <UserRound size={15} className="text-[var(--accent)]" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">Yo'lovchi</p>
                    <p className="text-xs font-bold truncate">{passengerName}</p>
                  </div>
                </div>

                <div className="space-y-2 mb-3">
                  <div className="flex items-start gap-2">
                    <Navigation size={14} className="text-[var(--success)] mt-0.5" />
                    <p className="text-xs font-medium truncate">{ride.startPoint?.address}</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin size={14} className="text-rose-500 mt-0.5" />
                    <p className="text-xs font-medium truncate">{ride.endPoint?.address}</p>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-3 border-t border-[var(--border)]">
                  <span className="text-xs text-[var(--text-secondary)]">
                    {ride.passengerCount || 1} yo'lovchi
                  </span>
                  <span className="text-sm font-bold text-[var(--success)]">
                    {Number(acceptedPrice || 0).toLocaleString()} so'm
                  </span>
                </div>
                {ride.status === 'completed' && <CashPaymentStatus rideId={ride._id} payment={ride.cashPayment} driver />}
              </div>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex justify-center items-center gap-4 mt-6">
              <button
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-semibold disabled:opacity-50"
              >
                Orqaga
              </button>
              <span className="text-xs font-medium">
                {currentPage} / {pagination.totalPages}
              </span>
              <button
                onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                disabled={currentPage === pagination.totalPages}
                className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-semibold disabled:opacity-50"
              >
                Oldinga
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DriverHistoryPage;