import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bookmark, Calendar, History, Receipt, RotateCcw, Star } from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import { activeRideQuery, rideKeys } from '../../api/rideQueries';
import { useAuthStore } from '../../store/authStore';
import { draftFromRide, emptySavedRoutes, routeKey, useSavedRoutes } from '../../store/savedRoutes';
import type { Ride } from '../../types';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import SkeletonCard from '../../components/common/SkeletonCard';
import CashPaymentStatus from '../../components/ride/CashPaymentStatus';
import ReceiptModal from '../../components/ride/ReceiptModal';
import ReviewModal from '../../components/ride/ReviewModal';
import RouteLegs from '../../components/ride/RouteLegs';

const historyFilters = ['all', 'completed', 'cancelled'] as const;
type HistoryFilter = typeof historyFilters[number];

export default function RideHistoryPage() {
  const { t, i18n } = useTranslation();
  const accountId = useAuthStore((state) => state.user?._id ?? '');
  const savedRoutes = useSavedRoutes((state) => state.byAccount[accountId] ?? emptySavedRoutes);
  const save = useSavedRoutes((state) => state.save);
  const remove = useSavedRoutes((state) => state.remove);
  const [params, setParams] = useSearchParams();
  const [reviewRide, setReviewRide] = useState<Ride | null>(null);
  const [receiptRide, setReceiptRide] = useState<Ride | null>(null);
  const activeRide = useQuery(activeRideQuery);

  const filterParam = params.get('status');
  const filter = filterParam === 'completed' || filterParam === 'cancelled' ? filterParam : 'all';
  const pageParam = Number(params.get('page'));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const history = useQuery({
    queryKey: [...rideKeys.history, filter, page],
    queryFn: () => rideApi.getRideHistory(page, filter === 'all' ? undefined : filter),
  });
  const totalPages = history.data?.pagination.totalPages ?? 1;
  const pageCashTotal = history.data?.data.reduce((total, ride) => total + (ride.cashPayment?.amount ?? 0), 0);

  function changePage(nextPage: number, nextFilter: HistoryFilter = filter) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (nextFilter === 'all') next.delete('status');
      else next.set('status', nextFilter);
      if (nextPage === 1) next.delete('page');
      else next.set('page', String(nextPage));
      return next;
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header>
        <h1 className="text-2xl font-bold">{t('history.title')}</h1>
        {Boolean(pageCashTotal) && (
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('ridesUx.pageCash', { fare: pageCashTotal?.toLocaleString(i18n.language) })}
          </p>
        )}
      </header>
      <div role="group" aria-label={t('ridesUx.filter')} className="flex flex-wrap gap-2">
        {historyFilters.map((item) => (
          <Button key={item} type="button" variant={filter === item ? 'primary' : 'secondary'}
            aria-pressed={filter === item} className="min-h-12" onClick={() => changePage(1, item)}>
            {t(item === 'all' ? 'ridesUx.all' : 'ridesUx.status.' + item)}
          </Button>
        ))}
      </div>

      {history.isError ? (
        <section role="alert" className="space-y-3 rounded-2xl border border-[var(--border)] p-4">
          <p>{t('ridesUx.loadError')}</p>
          <Button className="min-h-12" loading={history.isFetching} onClick={() => void history.refetch()}>
            {t('ridesUx.retry')}
          </Button>
        </section>
      ) : history.isPending ? <SkeletonCard count={3} /> : !history.data.data.length ? (
        <div className="grid justify-items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] p-8 text-center">
          <History size={25} aria-hidden="true" className="text-[var(--accent)]" />
          <p className="text-sm text-[var(--text-secondary)]">{t('history.empty')}</p>
          {filter !== 'all' && (
            <Button type="button" className="min-h-12" variant="secondary" onClick={() => changePage(1, 'all')}>{t('ridesUx.all')}</Button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {history.data.data.map((ride) => {
            const draft = draftFromRide(ride);
            const id = routeKey(draft);
            const saved = savedRoutes.some((route) => route.id === id);
            const fare = (ride.acceptedOffer?.offeredPrice ?? ride.proposedPrice).toLocaleString(i18n.language);
            return (
              <li key={ride._id} className="grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge status={ride.status} label={t('ridesUx.status.' + ride.status)} />
                  <time dateTime={ride.createdAt} className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                    <Calendar size={14} aria-hidden="true" />
                    {new Date(ride.createdAt).toLocaleDateString(i18n.language, { dateStyle: 'medium' })}
                  </time>
                </div>
                <RouteLegs start={ride.startPoint.address} end={ride.endPoint.address} />
                <div className="border-t border-[var(--border)] pt-3">
                  <p className="font-semibold">{t('ridesUx.fare', { fare })}</p>
                  <p className="text-sm text-[var(--text-secondary)]">{t('ridesUx.party', { count: ride.passengerCount })}</p>
                  {ride.status === 'completed' && <CashPaymentStatus rideId={ride._id} payment={ride.cashPayment} />}
                  {ride.status === 'cancelled' && ride.cancelledBy && (
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{t('ridesUx.cancelledBy.' + ride.cancelledBy)}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeRide.data?.ride === null && (
                    <Link to="/home" state={{ route: draft }}
                      className="inline-flex min-h-12 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-sm font-semibold">
                      <RotateCcw size={16} aria-hidden="true" /> {t('ridesUx.repeat')}
                    </Link>
                  )}
                  <Button type="button" variant="secondary" className="min-h-12" aria-pressed={saved}
                    leftIcon={<Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />}
                    onClick={() => saved ? remove(accountId, id) : save(accountId, draft)}>
                    {t(saved ? 'ridesUx.savedRemove' : 'ridesUx.save')}
                  </Button>
                  {ride.status === 'completed' && !ride.isReviewed && (
                    <Button type="button" variant="secondary" className="min-h-12"
                      leftIcon={<Star size={16} />} onClick={() => setReviewRide(ride)}>{t('ridesUx.review')}</Button>
                  )}
                  {ride.status === 'completed' && ride.isReviewed && <span className="text-xs text-[var(--text-secondary)]">{t('ridesUx.reviewed')}</span>}
                  {ride.cashPayment && (
                    <Button type="button" variant="secondary" className="min-h-12"
                      leftIcon={<Receipt size={16} />} onClick={() => setReceiptRide(ride)}>{t('ridesUx.receipt')}</Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!history.isPending && !history.isError && (totalPages > 1 || page > 1) && (
        <nav className="flex flex-wrap items-center justify-center gap-2" aria-label={t('ridesUx.pagination')}>
          <Button type="button" variant="secondary" className="min-h-12" disabled={page === 1}
            onClick={() => changePage(Math.min(page - 1, Math.max(1, totalPages)))}>{t('common.back')}</Button>
          <span className="px-1 text-sm">{page} / {Math.max(1, totalPages)}</span>
          <Button type="button" variant="secondary" className="min-h-12" disabled={page >= totalPages}
            onClick={() => changePage(page + 1)}>{t('ridesUx.next')}</Button>
        </nav>
      )}

      {reviewRide && (
        <ReviewModal isOpen onClose={() => setReviewRide(null)} rideId={reviewRide._id}
          driverName={[reviewRide.acceptedOffer?.driver?.firstName, reviewRide.acceptedOffer?.driver?.lastName]
            .filter(Boolean).join(' ') || t('ridesUx.driver')} />
      )}
      {receiptRide && <ReceiptModal isOpen onClose={() => setReceiptRide(null)} ride={receiptRide} />}
    </div>
  );
}
