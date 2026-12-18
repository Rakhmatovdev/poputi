import CashPaymentStatus from '../../components/ride/CashPaymentStatus';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, MapPin, Navigation, UserRound, TrendingUp, Star, CheckCircle2 } from 'lucide-react';
import { driverApi } from '../../api/driverApi';
import SkeletonCard from '../../components/common/SkeletonCard';
import Badge from '../../components/common/Badge';

const DriverHistoryPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'cancelled'>('all');

  const { data: historyData, isLoading } = useQuery({
    queryKey: ['driverRideHistory', page, statusFilter],
    queryFn: () => driverApi.getDriverHistory(page, 20, statusFilter === 'all' ? undefined : statusFilter),
  });

  const { data: statsData } = useQuery({
    queryKey: ['driverStats'],
    queryFn: driverApi.getDriverStats,
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--success)]">Haydovchi</span>
          <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">
            Qabul qilingan safarlar tarixi
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl shimmer border border-[var(--border)]" />
          <div className="h-24 rounded-2xl shimmer border border-[var(--border)]" />
          <div className="h-24 rounded-2xl shimmer border border-[var(--border)]" />
        </div>
        <SkeletonCard variant="history" count={3} />
      </div>
    );
  }

  const rides = (historyData as any)?.data || [];
  const completedRides = rides.filter((r: any) => r.status === 'completed');
  const totalEarnings = statsData?.totalEarnings ?? completedRides.reduce((sum: number, r: any) => sum + (r.cashPayment?.amount || 0), 0);
  const completedCount = statsData?.totalCompleted ?? completedRides.length;
  const ratingVal = statsData?.rating ?? 0;
  const dailyChart = statsData?.dailyChart ?? [];
  const maxDaily = Math.max(1, ...dailyChart.map((d) => d.earnings));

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

      {/* Earnings Summary & 7-Day Analytics Chart */}
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-center">
            <TrendingUp size={18} className="text-emerald-400 mx-auto mb-1" />
            <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">Jami daromad</p>
            <p className="font-bold text-sm text-emerald-400">{totalEarnings.toLocaleString()}</p>
            <p className="text-[9px] text-[var(--text-secondary)]">so&apos;m</p>
          </div>
          <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-2xl text-center">
            <CheckCircle2 size={18} className="text-blue-400 mx-auto mb-1" />
            <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">Yakunlangan</p>
            <p className="font-bold text-sm text-blue-400">{completedCount}</p>
            <p className="text-[9px] text-[var(--text-secondary)]">safar</p>
          </div>
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-center">
            <Star size={18} className="text-amber-400 mx-auto mb-1" />
            <p className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase">Reyting</p>
            <p className="font-bold text-sm text-amber-400">
              {ratingVal > 0 ? ratingVal.toFixed(1) : '—'}
            </p>
            <p className="text-[9px] text-[var(--text-secondary)]">yulduz</p>
          </div>
        </div>

        {dailyChart.length > 0 && (
          <div className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">Oxirgi 7 kunlik daromad</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Bugun: {(statsData?.todayEarnings ?? 0).toLocaleString()} so&apos;m ({statsData?.todayRides ?? 0} safar)
                </p>
              </div>
              <span className="text-xs font-extrabold text-[var(--accent)]">
                {(statsData?.weekEarnings ?? 0).toLocaleString()} so&apos;m
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
              {dailyChart.map((day) => {
                const heightPct = day.earnings > 0 ? Math.max(12, Math.round((day.earnings / maxDaily) * 100)) : 6;
                const label = new Date(day.date + 'T00:00:00').toLocaleDateString('uz-UZ', { weekday: 'short' });
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div
                      title={`${day.date}: ${day.earnings.toLocaleString()} so'm (${day.rides} safar)`}
                      className={`w-full max-w-[28px] rounded-t-lg transition-all duration-300 ${
                        day.earnings > 0
                          ? 'bg-gradient-to-t from-[var(--accent)] to-emerald-400'
                          : 'bg-[var(--surface-2)] border border-[var(--border)]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] font-semibold text-[var(--text-secondary)] uppercase">
                      {label.slice(0, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'Barchasi' },
          { id: 'completed', label: 'Yakunlangan' },
          { id: 'cancelled', label: 'Bekor qilingan' },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setStatusFilter(f.id as 'all' | 'completed' | 'cancelled');
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              statusFilter === f.id
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--surface-1)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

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
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <span>
                      {ride.rideType === 'parcel' ? '📦 Pochta' : `${ride.passengerCount || 1} yo'lovchi`}
                    </span>
                    {ride.passengerRating && (
                      <span className="inline-flex items-center gap-0.5 text-amber-400 font-bold">
                        · <Star size={12} fill="currentColor" /> {ride.passengerRating}
                      </span>
                    )}
                  </div>
                  <span className="text-sm font-bold text-[var(--success)]">
                    {Number(acceptedPrice || 0).toLocaleString()} so'm
                  </span>
                </div>
                {ride.reviewComment && (
                  <p className="mt-2 text-xs italic text-[var(--text-secondary)] bg-[var(--surface-2)] px-3 py-2 rounded-xl">
                    &ldquo;{ride.reviewComment}&rdquo;
                  </p>
                )}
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