import axiosClient from './axiosClient';
import type { EmergencyContact, User } from '../types';

type ApiEnvelope<T> = {
  success: boolean;
  message?: string;
  data?: T;
};

type ProfileUpdate = {
  firstName?: string;
  lastName?: string;
  birthMonth?: string;
  passportSeries?: string;
  preferredLanguage?: string;
  themePreference?: string;
  gender?: 'male' | 'female' | null;
  avatar?: File | Blob | string;
};

const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;
const hasBinary = (value: unknown): value is File | Blob => value instanceof File || value instanceof Blob;

function toFormData(data: Record<string, unknown>) {
  const formData = new FormData();

  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    formData.append(key, value as string | Blob);
  });

  return formData;
}

export const authApi = {
  sendOTP: (phoneNumber: string) =>
    axiosClient.post('/auth/send-otp', { phoneNumber }).then(res => payload<{
      phoneNumber: string;
      expiresIn: number;
      otp?: string;
    }>(res)),

  verifyOTP: (phoneNumber: string, code: string) =>
    axiosClient.post('/auth/verify-otp', { phoneNumber, otp: code }).then(res => payload<{
      accessToken: string;
      refreshToken: string;
      user: any;
      isNewUser: boolean;
    }>(res)),

  refreshToken: (refreshToken: string) =>
    axiosClient.post('/auth/refresh-token', { refreshToken }).then(res => payload<{ accessToken: string }>(res)),

  logout: (refreshToken?: string | null, pushToken?: string | null) =>
    axiosClient.post('/auth/logout', { refreshToken, pushToken }).then(res => payload(res)),

  completeProfile: (data: {
    firstName: string;
    lastName: string;
    birthMonth?: string;
    passportSeries?: string;
  }) => axiosClient.put('/users/complete-profile', data).then(res => payload<{ user: any }>(res).user),

  updateProfile: (data: ProfileUpdate | FormData) => {
    if (data instanceof FormData) {
      return axiosClient.put('/users/update-profile', data).then(res => payload<{ user: any }>(res).user);
    }

    if (data.preferredLanguage && Object.keys(data).length === 1) {
      return axiosClient.patch('/users/settings/language', { preferredLanguage: data.preferredLanguage })
        .then(() => ({ preferredLanguage: data.preferredLanguage }));
    }

    if (data.themePreference && Object.keys(data).length === 1) {
      return axiosClient.patch('/users/settings/theme', { themePreference: data.themePreference })
        .then(() => ({ themePreference: data.themePreference }));
    }

    const body = hasBinary(data.avatar) ? toFormData(data as Record<string, unknown>) : data;
    return axiosClient.put('/users/update-profile', body).then(res => payload<{ user: any }>(res).user);
  },

  getProfile: () => axiosClient.get('/users/me').then(res => payload<{ user: any }>(res).user),

  updateSafetySettings: (data: {
    emergencyContacts?: EmergencyContact[];
    autoShareSos?: boolean;
    gender?: 'male' | 'female' | null;
  }) => axiosClient.put('/users/me/safety-settings', data).then(res => payload<{ user: User }>(res).user),

  getBlockedUsers: () =>
    axiosClient.get('/users/me/blocked').then(res => payload<{ blockedUsers: User[] }>(res).blockedUsers ?? []),

  blockPeer: (targetUserId: string) =>
    axiosClient.post(`/users/me/block/${targetUserId}`).then(res => payload<{ blockedUsers: User[] }>(res).blockedUsers ?? []),

  unblockPeer: (targetUserId: string) =>
    axiosClient.delete(`/users/me/block/${targetUserId}`).then(res => payload<{ blockedUsers: User[] }>(res).blockedUsers ?? []),

  deleteAccount: () => axiosClient.delete('/users/me').then(res => payload(res)),
};
