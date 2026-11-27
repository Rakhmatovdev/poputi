import { ArrowRight, Route } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Ride } from '../../types';
import RouteLegs from './RouteLegs';

export default function ActiveRidePanel({ ride }: { ride: Ride }) {
  const { t, i18n } = useTranslation();
  const fare = (ride.acceptedOffer?.offeredPrice ?? ride.proposedPrice).toLocaleString(i18n.language);
  const cta = ride.status === 'pending' || ride.status === 'offered' ? 'viewOffers' : 'viewRide';

  return (
    <section className="mx-auto max-w-xl px-4 py-6 sm:py-10" aria-labelledby="active-ride-title">
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-1)]">
        <header className="flex items-start gap-3 border-b border-[var(--border)] p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--surface-2)] text-[var(--accent)]">
            <Route size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 id="active-ride-title" className="text-xl font-bold">{t('ridesUx.active')}</h1>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{t('ridesUx.status.' + ride.status)}</p>
          </div>
        </header>
        <div className="grid gap-4 p-5">
          <RouteLegs start={ride.startPoint.address} end={ride.endPoint.address} />
          <p className="rounded-lg bg-[var(--surface-2)] px-3 py-2 text-sm font-bold">
            {t('ridesUx.fare', { fare })}
          </p>
          <Link to={`/offers/${ride._id}`} className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-[var(--accent)] px-4 font-semibold text-[#20150f]">
            {t('ridesUx.' + cta)} <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
