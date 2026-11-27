import { useNotificationStore } from '../store/notificationStore';

export function useNotifications() {
  const notifications = useNotificationStore((s) => s.notifications);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const addNotification = useNotificationStore((s) => s.addNotification);
  const setNotifications = useNotificationStore((s) => s.setNotifications);
  const deleteNotification = useNotificationStore((s) => s.deleteNotification);

  return {
    notifications,
    unreadCount,
    markRead,
    markAllRead,
    addNotification,
    setNotifications,
    deleteNotification,
  };
}
