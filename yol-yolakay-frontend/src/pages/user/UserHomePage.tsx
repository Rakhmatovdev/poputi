import { lazy, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { activeRideQuery } from '../../api/rideQueries';
import type { RouteDraft } from '../../store/savedRoutes';
import ActiveRidePanel from '../../components/ride/ActiveRidePanel';
import Button from '../../components/common/Button';
import SkeletonCard from '../../components/common/SkeletonCard';

const RideComposer = lazy(() => import('./RideComposer'));

export default function UserHomePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const ride = useQuery(activeRideQuery);
  const loading = <div className="mx-auto max-w-xl p-4"><SkeletonCard count={2} /></div>;

  if (ride.isPending) return loading;
  if (ride.isError && !ride.data) {
    return (
      <section className="mx-auto max-w-xl space-y-3 p-4" role="alert">
        <p>{t('ridesUx.loadError')}</p>
        <Button type="button" onClick={() => void ride.refetch()} loading={ride.isFetching}>
          {t('ridesUx.retry')}
        </Button>
      </section>
    );
  }
  if (ride.data?.ride) return <ActiveRidePanel ride={ride.data.ride} />;

  return (
    <Suspense fallback={loading}>
      <RideComposer initialRoute={(location.state as { route?: RouteDraft } | null)?.route} />
    </Suspense>
  );
}
