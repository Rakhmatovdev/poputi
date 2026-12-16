import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, Outlet } from 'react-router-dom';
import { Car, History, Home, Search, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import NotificationBell from '../components/common/NotificationBell';
import ThemeSwitcher from '../components/common/ThemeSwitcher';
import LanguageSwitcher from '../components/common/LanguageSwitcher';

import SosButton from '../components/common/SosButton';
import NetworkBanner from '../components/common/NetworkBanner';
import { triggerHaptic } from '../hooks/useHaptic';
import { activeRideQuery } from '../api/rideQueries';
import { useSocket } from '../context/SocketContext';
import RoleNavigation from './RoleNavigation';

const UserLayout: React.FC = () => {
  const { t } = useTranslation();
  const { data } = useQuery(activeRideQuery);
  const activeRide = data?.ride;
  const rideId = activeRide?._id;
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket || !rideId) return;
    const join = () => socket.emit('ride:join', { rideId });
    if (socket.connected) join();
    socket.on('connect', join);
    return () => { socket.off('connect', join); };
  }, [rideId, socket]);

  const rideInfo = activeRide
    ? {
        startAddress: activeRide.startPoint?.address,
        endAddress: activeRide.endPoint?.address,
        driverName: activeRide.acceptedOffer?.driver
          ? `${activeRide.acceptedOffer.driver.firstName || ''} ${activeRide.acceptedOffer.driver.lastName || ''}`.trim()
          : undefined,
      }
    : undefined;

  const navItems = [
    { path: '/home', icon: Home, label: t('nav.home'), related: ['/offers/'] },
    { path: '/search', icon: Search, label: t('nav.search') },
    { path: '/history', icon: History, label: t('nav.history') },
    { path: '/profile', icon: User, label: t('nav.profile'), related: ['/settings'] },
  ];

  return (
    <div className="passenger-shell">
      <NetworkBanner />
      <header className="passenger-topbar">
        <Link
          className="role-brand"
          to="/home"
          onClick={() => triggerHaptic(10)}
        >
          <span className="role-brand-mark"><Car size={20} aria-hidden="true" /></span>
          <span><strong>Yo'l-Yo'lakay</strong><small>{t('journey.passenger')}</small></span>
        </Link>

        <RoleNavigation label={t('journey.passengerNav')} items={navItems} />
        <div className="role-top-actions">
          <SosButton inline rideInfo={rideInfo} rideId={activeRide && ['accepted', 'in_progress'].includes(activeRide.status) ? activeRide._id : undefined} />
          <LanguageSwitcher compact />
          <ThemeSwitcher />
          <NotificationBell />
        </div>
      </header>

      <main className="passenger-content"><Outlet /></main>

    </div>
  );
};

export default UserLayout;
