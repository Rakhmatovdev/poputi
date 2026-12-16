import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Car, CirclePower, History, LayoutList, Route as RouteIcon, User } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import ThemeSwitcher from '../components/common/ThemeSwitcher';
import LanguageSwitcher from '../components/common/LanguageSwitcher';
import NotificationBell from '../components/common/NotificationBell';
import { useAuthStore } from '../store/authStore';
import { driverApi } from '../api/driverApi';

import NetworkBanner from '../components/common/NetworkBanner';
import SosButton from '../components/common/SosButton';
import { triggerHaptic } from '../hooks/useHaptic';
import { useToast } from '../components/common/useToast';
import RoleNavigation from './RoleNavigation';

export interface DriverActions {
  toggleAvailability: () => void;
  availabilityPending: boolean;
}

const DriverLayout: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuthStore();
  const { showToast } = useToast();

  const toggleOnlineMutation = useMutation({
    mutationFn: driverApi.toggleOnline,
    onSuccess: (data) => {
      triggerHaptic([20, 50, 20]);
      updateUser({ isOnline: data.isOnline });
      queryClient.invalidateQueries({ queryKey: ['driverProfile'] });
    },
    onError: () => showToast(t('journey.availabilityError'), 'error'),
  });
  const actions: DriverActions = {
    toggleAvailability: () => toggleOnlineMutation.mutate(),
    availabilityPending: toggleOnlineMutation.isPending,
  };

  const navItems = [
    { path: '/driver', icon: LayoutList, label: t('nav.orders'), related: ['/driver/offer/'] },
    { path: '/driver/trips', icon: RouteIcon, label: t('nav.route') },
    { path: '/driver/history', icon: History, label: t('nav.history') },
    { path: '/driver/profile', icon: User, label: t('nav.profile'), related: ['/driver/settings'] },
  ];

  return (
    <div className="driver-shell">
      <NetworkBanner />
      <header className="driver-topbar">
        <Link
          className="role-brand"
          to="/driver"
          onClick={() => triggerHaptic(10)}
        >
          <span className="role-brand-mark"><Car size={20} aria-hidden="true" /></span>
          <span><strong>Yo'l-Yo'lakay</strong><small>{t('ridesUx.driver')}</small></span>
        </Link>

        <RoleNavigation label={t('journey.driverNav')} items={navItems} />

        <div className="role-top-actions">
          <button
            type="button"
            onClick={actions.toggleAvailability}
            disabled={actions.availabilityPending}
            aria-label={t('journey.available')}
            aria-pressed={Boolean(user?.isOnline)}
            title={t(user?.isOnline ? 'journey.available' : 'journey.unavailable')}
            className={'driver-status ' + (user?.isOnline ? 'is-online' : 'is-offline')}
          >
            <CirclePower size={17} aria-hidden="true" />
            <span className="driver-status-label">{t(user?.isOnline ? 'journey.available' : 'journey.unavailable')}</span>
          </button>
          <SosButton inline />
          <LanguageSwitcher compact />
          <ThemeSwitcher />
          <NotificationBell />
        </div>
      </header>

      <main className="driver-content"><Outlet context={actions} /></main>

    </div>
  );
};

export default DriverLayout;
