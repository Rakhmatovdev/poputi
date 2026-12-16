import axiosClient from './axiosClient';
import type { Notification } from '../types';

interface NotificationPage {
  data: Notification[];
  pagination: { page: number; hasNextPage: boolean };
}

export const notificationKeys = {
  account: (userId: string | undefined) => ['notifications', userId] as const,
  list: (userId: string | undefined, unreadOnly: boolean) =>
    [...notificationKeys.account(userId), 'list', unreadOnly] as const,
  count: (userId: string | undefined) => [...notificationKeys.account(userId), 'count'] as const,
};

export const notificationApi = {
  getNotifications: (page: number, unreadOnly: boolean, signal: AbortSignal) =>
    axiosClient.get<unknown, NotificationPage>('/notifications', {
      params: { page, unread: unreadOnly },
      signal,
    }),
  markRead: (id: string) => axiosClient.patch(`/notifications/${id}/read`),
  markAllRead: () => axiosClient.patch('/notifications/read-all'),
  getUnreadCount: async (signal: AbortSignal) => {
    const { data } = await axiosClient.get<unknown, { data: { unreadCount: number } }>(
      '/notifications/unread-count', { signal },
    );
    return data.unreadCount;
  },
};
