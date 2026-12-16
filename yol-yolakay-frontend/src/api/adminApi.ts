import axiosClient from './axiosClient';

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T; pagination?: unknown };
const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;

interface PilotWeek {
  from: string;
  to: string;
  requested?: number;
  withoutOffer?: number;
  firstOfferP50Seconds?: number | null;
  firstOfferP90Seconds?: number | null;
  accepted: number;
  completed: number;
}

export const adminApi = {
  getPilotMetrics: () => axiosClient.get('/admin/stats/pilot').then(res => payload<{ weeks: PilotWeek[] }>(res).weeks),

  getDashboardStats: () => axiosClient.get('/admin/stats/dashboard').then(res => {
    const stats = payload<{ stats: any }>(res).stats;
    return {
      totalUsers: stats.users?.total ?? 0,
      totalDrivers: stats.drivers?.total ?? 0,
      activeRides: (stats.rides?.byStatus?.pending ?? 0) +
        (stats.rides?.byStatus?.offered ?? 0) +
        (stats.rides?.byStatus?.accepted ?? 0) +
        (stats.rides?.byStatus?.in_progress ?? 0),
      completedRides: stats.rides?.byStatus?.completed ?? 0,
      raw: stats,
    };
  }),

  getUsers: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    role?: string;
    isActive?: boolean;
    q?: string;
  }) => {
    const queryParams = { ...params };
    if (queryParams.q && !queryParams.search) {
      queryParams.search = queryParams.q;
    }
    return axiosClient.get('/users', { params: queryParams }).then(res => res as any);
  },

  getDrivers: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    isApproved?: boolean;
  }) => axiosClient.get('/drivers', { params }).then(res => res as any),

  blockUser: (id: string) => axiosClient.patch(`/users/${id}/block`).then(res => payload(res)),

  unblockUser: (id: string) => axiosClient.patch(`/users/${id}/unblock`).then(res => payload(res)),

  deleteUser: (id: string) => axiosClient.delete(`/users/${id}`).then(res => payload(res)),

  approveDriver: (id: string) => axiosClient.patch(`/drivers/${id}/approve`).then(res => payload<{ driverProfile: any }>(res).driverProfile),

  rejectDriver: (id: string) => axiosClient.patch(`/drivers/${id}/reject`).then(res => payload<{ driverProfile: any }>(res).driverProfile),

  getRoles: () => axiosClient.get('/admin/roles').then(res => payload<{ roles: any[] }>(res).roles ?? []),

  createRole: (data: { name: string; permissions: string[] }) =>
    axiosClient.post('/admin/roles', data).then(res => payload<{ role: any }>(res).role),

  updateRole: (id: string, data: { name?: string; permissions?: string[] }) =>
    axiosClient.put(`/admin/roles/${id}`, data).then(res => payload<{ role: any }>(res).role),

  deleteRole: (id: string) => axiosClient.delete(`/admin/roles/${id}`).then(res => payload(res)),

  globalSearch: (params: { q: string; type?: string }) => {
    if (params.type === 'rides') {
      return axiosClient.get('/admin/rides').then(res => ({ rides: res as any }));
    }
    return axiosClient.get('/admin/search', { params }).then(res => payload<{ results: any }>(res).results);
  },

  getOnlineUsers: () => axiosClient.get('/admin/users/online').then(res => payload<{ onlineUsers: any[] }>(res).onlineUsers ?? []),

  getRides: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
  }) => axiosClient.get('/admin/rides', { params }).then(res => res as any),
  sendBulkNotification: (data: {
    title: string;
    body: string;
    type?: string;
    userIds?: string[];
    sendToAll?: boolean;
    data?: Record<string, unknown>;
  }) => axiosClient.post('/admin/notifications/bulk', data).then(res => payload(res)),
  getAuditLogs: (params?: {
    page?: number;
    limit?: number;
    action?: string;
    entityType?: string;
  }) => axiosClient.get('/admin/audit-logs', { params }).then(res => res as any),
  updateRideStatus: (id: string, data: { status: string; reason?: string }) =>
    axiosClient.patch(`/rides/${id}/status`, data).then(res => payload<{ ride: any }>(res).ride),
  updateUserAdmin: (id: string, data: { role?: string; isActive?: boolean }) =>
    axiosClient.patch(`/users/${id}/admin`, data).then(res => payload<{ user: any }>(res).user),
};
