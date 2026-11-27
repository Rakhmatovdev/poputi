import axiosClient from './axiosClient';

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T };
const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;

export const notificationApi = {
  getNotifications: (page = 1, limit = 20) =>
    axiosClient.get(`/notifications?page=${page}&limit=${limit}`).then(res => res as any),

  markRead: (id: string) => axiosClient.patch(`/notifications/${id}/read`).then(res => payload(res)),

  markAllRead: () => axiosClient.patch('/notifications/read-all').then(res => payload(res)),

  deleteNotification: (id: string) => axiosClient.delete(`/notifications/${id}`).then(res => payload(res)),

  getUnreadCount: () => axiosClient.get('/notifications/unread-count').then(res => payload<{ unreadCount: number }>(res).unreadCount),
};