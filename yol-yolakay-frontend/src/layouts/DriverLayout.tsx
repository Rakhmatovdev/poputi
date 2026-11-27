import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Car, History, LayoutList, Route as RouteIcon, User } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import ThemeSwitcher from '../components/common/ThemeSwitcher';
import LanguageSwitcher from '../components/common/LanguageSwitcher';
import { useAuthStore } from '../store/authStore';
import { driverApi } from '../api/driverApi';

import NetworkBanner from '../components/common/NetworkBanner';
import SosButton from '../components/common/SosButton';
import { triggerHaptic } from '../hooks/useHaptic';

const DriverLayout: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, updateUser } = useAuthStore();

  const toggleOnlineMutation = useMutation({
    mutationFn: driverApi.toggleOnline,
    onSuccess: (data) => {
      triggerHaptic([20, 50, 20]);
      updateUser({ isOnline: data.isOnline });
      queryClient.invalidateQueries({ queryKey: ['driverProfile'] });
    },
  });

  const navItems = [
    { path: '/driver', icon: LayoutList, label: t('nav.orders') },
    { path: '/driver/trips', icon: RouteIcon, label: t('nav.route') },
    { path: '/driver/history', icon: History, label: t('nav.history') },
    { path: '/driver/profile', icon: User, label: t('nav.profile') },
  ];

  return (
    <div className="driver-shell">
      <NetworkBanner />
      <header className="driver-topbar">
        <button
          className="role-brand"
          onClick={() => { triggerHaptic(10); navigate('/driver'); }}
          type="button"
        >
          <span className="role-brand-mark"><Car size={18} /></span>
          <span><strong>Yo'l-Yo'lakay</strong><small>HAYDOVCHI</small></span>
        </button>

        <div className="role-top-actions">
          <button
            type="button"
            onClick={() => toggleOnlineMutation.mutate()}
            disabled={toggleOnlineMutation.isPending}
            className={'driver-status ' + (user?.isOnline ? 'is-online' : 'is-offline')}
          >
            <i />
            {user?.isOnline ? 'ONLINE' : 'OFFLINE'}
          </button>
          <LanguageSwitcher compact />
          <ThemeSwitcher />
        </div>
      </header>

      <main className="driver-content"><Outlet /></main>
      <SosButton />

      <nav className="role-bottom-nav" aria-label="Driver navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.path === '/driver'
            ? location.pathname === '/driver'
            : location.pathname.startsWith(item.path);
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

export default DriverLayout;