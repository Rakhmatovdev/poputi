import { ArrowRight, MessageSquare, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Ride } from '../../types';
import RouteLegs from './RouteLegs';

export default function ActiveRidePanel({ ride }: { ride: Ride }) {
  const { t, i18n } = useTranslation();
  const fare = (ride.acceptedOffer?.offeredPrice ?? ride.proposedPrice).toLocaleString(i18n.language);
  const cta = ride.status === 'pending' || ride.status === 'offered' ? 'viewOffers' : 'viewRide';
  const ridePath = '/offers/' + ride._id;

  return (
    <section className="journey-workspace" aria-labelledby="active-ride-title">
      <header className="journey-heading">
        <h1 id="active-ride-title">{t('ridesUx.active')}</h1>
      </header>
      <div className="journey-card journey-ride-summary journey-active-panel">
        <header className="journey-card-head">
          <h2>{t('ridePlanner.route')}</h2>
          <span className="journey-status">{t('ridesUx.status.' + ride.status)}</span>
        </header>
        <RouteLegs start={ride.startPoint.address} end={ride.endPoint.address} />
        <div className="journey-ride-foot">
          <strong>{t('ridesUx.fare', { fare })}</strong>
          <span className="journey-status"><Users size={16} aria-hidden="true" />{t('ridesUx.party', { count: ride.passengerCount })}</span>
        </div>
        <div className="journey-action-row">
          <Link to={ridePath} className="journey-primary">
            {t('ridesUx.' + cta)} <ArrowRight size={18} aria-hidden="true" />
          </Link>
          {ride.acceptedOffer?.driver && (
            <Link to={ridePath + '?chat=1'} className="driver-request-link">
              <MessageSquare size={17} aria-hidden="true" />{t('pilot.chat')}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
