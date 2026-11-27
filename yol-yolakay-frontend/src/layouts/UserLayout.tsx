import React, { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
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

const UserLayout: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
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
    { path: '/home', icon: Home, label: t('nav.home') },
    { path: '/search', icon: Search, label: t('nav.search') },
    { path: '/history', icon: History, label: t('nav.history') },
    { path: '/profile', icon: User, label: t('nav.profile') },
  ];

  return (
    <div className="passenger-shell">
      <NetworkBanner />
      <header className="passenger-topbar">
        <button
          className="role-brand"
          onClick={() => { triggerHaptic(10); navigate('/home'); }}
          type="button"
        >
          <span className="role-brand-mark"><Car size={18} /></span>
          <span><strong>Yo'l-Yo'lakay</strong><small>YO'LOVCHI</small></span>
        </button>
        <div className="role-top-actions">
          <LanguageSwitcher compact />
          <ThemeSwitcher />
          <NotificationBell />
        </div>
      </header>

      <main className="passenger-content"><Outlet /></main>
      <SosButton rideInfo={rideInfo} rideId={activeRide && ['accepted', 'in_progress'].includes(activeRide.status) ? activeRide._id : undefined} />

      <nav className="role-bottom-nav" aria-label="Passenger navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname.startsWith(item.path) ||
            (item.path === '/home' && location.pathname.startsWith('/offers/'));
          return (
            <button
              key={item.path}
              onClick={() => { triggerHaptic(12); navigate(item.path); }}
              aria-current={isActive ? 'page' : undefined}
              className={isActive ? 'is-active' : ''}
              type="button"
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default UserLayout;