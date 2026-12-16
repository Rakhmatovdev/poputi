import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCheck, Car, CheckCircle, MessageSquare, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useNotificationActions, useNotificationList, useUnreadNotificationCount } from '../../hooks/useNotifications';
import { useAuthStore } from '../../store/authStore';
import type { NotificationType } from '../../types';
import { getNotificationsPath, getRideNotificationPath } from '../../utils/rideNotificationPath';
import { formatNotificationTime } from '../../utils/formatNotificationTime';

function getNotifIcon(type: NotificationType) {
  switch (type) {
    case 'new_offer': return <Car size={16} className="text-[#FFB020]" />;
    case 'offer_accepted': return <CheckCircle size={16} className="text-[#00C2A8]" />;
    case 'ride_cancelled': return <XCircle size={16} className="text-red-400" />;
    case 'chat_message': return <MessageSquare size={16} className="text-blue-400" />;
    default: return <Bell size={16} className="text-[var(--text-secondary)]" />;
  }
}

export const NotificationBell: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.user?.role);
  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const list = useNotificationList(false, isOpen);
  const { markRead, markAllRead } = useNotificationActions();

  const recent = list.data?.pages[0]?.data.slice(0, 5) ?? [];

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isOpen]);

  return (
    <div className="relative">
      <motion.button
        type="button"
        ref={trigger}
        aria-label={t('notifications.title')}
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'notification-preview' : undefined}
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen((open) => !open)}
        className="relative z-20 grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--border)] transition-colors"
      >
        <Bell size={20} />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span
              aria-label={t('journey.unread')}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-[#FFB020] text-[#101B33] text-[10px] font-bold rounded-full flex items-center justify-center px-1"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
            <motion.div
              id="notification-preview"
              initial={{ opacity: 0, scale: 0.95, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -8 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full mt-2 z-20 w-[min(20rem,calc(100vw-1.5rem))] bg-[var(--surface-1)] border border-[var(--border)] rounded-3xl shadow-2xl shadow-black/30 overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
                <h3 className="font-semibold font-display text-[var(--text-primary)]">
                  {t('notifications.title')}
                </h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    disabled={markAllRead.isPending}
                    onClick={() => markAllRead.mutate()}
                    className="flex items-center gap-1 text-xs text-[#FFB020] hover:text-[#FFC040] font-medium"
                  >
                    <CheckCheck size={14} />
                    {t('notifications.markAllRead')}
                  </button>
                )}
              </div>

              {/* Notifications list */}
              <div className="max-h-80 overflow-y-auto">
                {list.isPending ? (
                  <p className="p-4 text-sm text-[var(--text-secondary)]" role="status">{t('common.loading')}</p>
                ) : list.isError && !list.data ? (
                  <div className="p-4 text-sm text-[var(--text-secondary)]" role="alert">
                    <p>{t('errors.network')}</p>
                    <button type="button" className="min-h-12" onClick={() => void list.refetch()}>
                      {t('ridesUx.retry')}
                    </button>
                  </div>
                ) : recent.length === 0 ? (
                  <div className="p-6 text-center text-[var(--text-secondary)] text-sm">
                    <Bell size={32} className="mx-auto mb-2 opacity-30" />
                    <p>{t('notifications.empty')}</p>
                  </div>
                ) : (
                  recent.map((notif) => (
                    <motion.button
                      type="button"
                      key={notif._id}
                      whileHover={{ backgroundColor: 'var(--surface-2)' }}
                      onClick={() => {
                        if (!notif.isRead) markRead.mutate(notif._id);
                        setIsOpen(false);
                        const path = getRideNotificationPath(notif.data?.rideId, notif.type, role);
                        navigate(path ?? getNotificationsPath(role));
                      }}
                      className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors ${
                        !notif.isRead ? 'bg-[#FFB020]/5' : ''
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-[var(--surface-2)] flex items-center justify-center shrink-0 mt-0.5">
                        {getNotifIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm font-medium text-[var(--text-primary)] truncate ${!notif.isRead ? 'font-semibold' : ''}`}>
                          {notif.title}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">{notif.body}</p>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5 opacity-70">
                          {formatNotificationTime(notif.createdAt, i18n.language)}
                        </p>
                      </div>
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#FFB020] shrink-0 mt-2" />
                      )}
                    </motion.button>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="p-3 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      navigate(getNotificationsPath(role));
                    }}
                    className="w-full text-center text-sm text-[#FFB020] hover:text-[#FFC040] font-medium min-h-12"
                  >
                    {t('ridesUx.seeNotifications')}
                  </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
