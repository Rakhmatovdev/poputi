import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Car,
  FileClock,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Route,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import ThemeSwitcher from '../components/common/ThemeSwitcher';
import LanguageSwitcher from '../components/common/LanguageSwitcher';
import { useAuthStore } from '../store/authStore';

const AdminLayout: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuItems = [
    { path: '/admin/dashboard', icon: LayoutDashboard, label: 'Boshqaruv markazi' },
    { path: '/admin/users', icon: Users, label: t('admin.users.title') },
    { path: '/admin/drivers', icon: Car, label: t('admin.drivers.title') },
    { path: '/admin/rides', icon: Map, label: 'Safarlar' },
    { path: '/admin/roles', icon: Shield, label: t('admin.roles.title') },
    { path: '/admin/audit-logs', icon: FileClock, label: 'Audit log' },
  ];

  const currentItem = menuItems.find((item) => location.pathname.startsWith(item.path));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="admin-shell">
      <aside className={'admin-sidebar ' + (sidebarOpen ? 'is-open' : '')}>
        <div className="admin-brand">
          <span className="admin-brand-mark"><Route size={19} /></span>
          <span>
            <strong>Yo'l-Yo'lakay</strong>
            <small>CONTROL CENTER</small>
          </span>
          <button type="button" className="admin-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Menyuni yopish">
            <X size={18} />
          </button>
        </div>

        <div className="admin-section-label">Platforma</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  navigate(item.path);
                  setSidebarOpen(false);
                }}
                className={isActive ? 'is-active' : ''}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-account">
          <div className="admin-account-avatar">{user?.firstName?.slice(0, 1) || 'A'}</div>
          <div>
            <strong>{user?.firstName || 'Administrator'} {user?.lastName || ''}</strong>
            <small>{user?.role === 'moderator' ? 'MODERATOR' : 'SUPER ADMIN'}</small>
          </div>
          <button type="button" onClick={handleLogout} title={t('profile.logout')}><LogOut size={17} /></button>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <button type="button" onClick={() => setSidebarOpen(true)} className="admin-menu-button" aria-label="Menyuni ochish">
              <Menu size={20} />
            </button>
            <span>
              <small>ADMIN / {currentItem?.label.toUpperCase() || 'DASHBOARD'}</small>
              <strong>{currentItem?.label || 'Boshqaruv markazi'}</strong>
            </span>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-system-state"><i /> Tizim ishlayapti</span>
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
        </header>
        <main className="admin-content"><Outlet /></main>
      </div>

      {sidebarOpen && <button type="button" className="admin-overlay" onClick={() => setSidebarOpen(false)} aria-label="Menyuni yopish" />}
    </div>
  );
};

export default AdminLayout;