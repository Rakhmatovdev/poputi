import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, Car, Check, MessageSquare, Route, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { notificationApi } from '../../api/notificationApi';
import { useNotificationStore } from '../../store/notificationStore';
import Loader from '../../components/common/Loader';

const TYPE_META: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  new_offer:       { icon: Car,          color: 'text-amber-400',  bg: 'bg-amber-500/10' },
  offer_accepted:  { icon: Route,        color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  ride_cancelled:  { icon: X,            color: 'text-rose-400',   bg: 'bg-rose-500/10' },
  chat_message:    { icon: MessageSquare, color: 'text-blue-400',   bg: 'bg-blue-500/10' },
  ride_completed:  { icon: Bell,         color: 'text-violet-400', bg: 'bg-violet-500/10' },
};

function getNavigationPath(n: any): string | null {
  const data = n.data || {};
  switch (n.type) {
    case 'new_offer':      return data.rideId ? `/offers/${data.rideId}` : null;
    case 'offer_accepted': return '/history';
    case 'ride_cancelled': return '/home';
    case 'ride_completed': return '/history';
    case 'chat_message':   return data.rideId ? `/offers/${data.rideId}` : null;
    default:               return null;
  }
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Hozirgina';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  return new Date(dateStr).toLocaleDateString('uz-UZ');
}

const NotificationsPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notifications, setNotifications, markAllRead } = useNotificationStore();

  const { isLoading } = useQuery({
    queryKey: ['notificationsList'],
    queryFn: async () => {
      const data = await notificationApi.getNotifications();
      setNotifications((data as any)?.data || []);
      return data;
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: notificationApi.markAllRead,
    onSuccess: () => {
      markAllRead();
      queryClient.invalidateQueries({ queryKey: ['notificationsList'] });
    },
  });

  const handleClick = (n: any) => {
    const path = getNavigationPath(n);
    if (path) navigate(path);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');

  if (isLoading) return <Loader />;

  const filteredNotifications = notifications.filter((n) => {
    if (filterTab === 'unread') return !n.isRead;
    return true;
  });

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-2xl">{t('notifications.title')}</h2>
          {unreadCount > 0 && (
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {unreadCount} ta o'qilmagan
            </p>
          )}
        </div>
        {notifications.length > 0 && (
          <button
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isPending || unreadCount === 0}
            className="text-xs text-[var(--accent)] font-semibold flex items-center gap-1 hover:underline disabled:opacity-40"
          >
            <Check size={14} />
            <span>{t('notifications.markAllRead')}</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      {notifications.length > 0 && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              filterTab === 'all'
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)]'
            }`}
          >
            Barchasi ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('unread')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              filterTab === 'unread'
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)]'
            }`}
          >
            O'qilmagan ({unreadCount})
          </button>
        </div>
      )}

      {/* Empty state */}
      {filteredNotifications.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-16 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl"
        >
          <div className="w-14 h-14 rounded-2xl bg-[var(--surface-2)] flex items-center justify-center mx-auto mb-3">
            <BellOff size={24} className="text-[var(--text-secondary)]" />
          </div>
          <p className="text-sm font-bold text-[var(--text-secondary)]">{t('notifications.empty')}</p>
          <p className="text-xs text-[var(--text-secondary)]/60 mt-1">Yangi bildirishnomalar shu yerda ko'rinadi</p>
        </motion.div>
      ) : (
        <AnimatePresence>
          <div className="space-y-2">
            {filteredNotifications.map((n, i) => {
              const meta = TYPE_META[n.type] || { icon: Bell, color: 'text-[var(--accent)]', bg: 'bg-[var(--accent)]/10' };
              const IconComp = meta.icon;
              const path = getNavigationPath(n);
              const isClickable = !!path;

              return (
                <motion.div
                  key={n._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  onClick={() => handleClick(n)}
                  className={`p-4 rounded-2xl border transition-all flex gap-3 ${
                    !n.isRead
                      ? 'bg-[var(--surface-1)] border-[var(--accent)]/20 shadow-sm'
                      : 'bg-[var(--surface-1)]/60 border-[var(--border)]'
                  } ${
                    isClickable ? 'cursor-pointer hover:border-[var(--accent)]/40 hover:shadow-md' : ''
                  }`}
                >
                  {/* Icon */}
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${meta.bg}`}>
                    <IconComp size={16} className={meta.color} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className={`text-xs font-bold truncate ${!n.isRead ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                        {n.title}
                      </h4>
                      <span className="text-[9px] text-[var(--text-secondary)] flex-shrink-0">
                        {timeAgo(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed mt-0.5 line-clamp-2">
                      {n.body}
                    </p>
                    {isClickable && (
                      <p className="text-[10px] text-[var(--accent)] font-semibold mt-1">Ko'rish →</p>
                    )}
                  </div>

                  {/* Unread dot */}
                  {!n.isRead && (
                    <div className="w-2 h-2 rounded-full bg-[var(--accent)] flex-shrink-0 mt-1" />
                  )}
                </motion.div>
              );
            })}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
};

export default NotificationsPage;
