import axiosClient from './axiosClient';
import type { CashPayment, Coordinates } from '../types';

export interface SosRequest {
  _id: string;
  createdAt: string;
  reviewedAt?: string | null;
  location?: Coordinates;
}

export interface AdminSosRequest extends SosRequest {
  ride?: { startPoint?: { address: string }; endPoint?: { address: string }; status: string };
  requester?: { firstName?: string; lastName?: string; phoneNumber?: string };
}

type Response<T> = { data: T };

export const rideSupportApi = {
  confirmCash: async (rideId: string) => {
    const result = await axiosClient.patch(`/rides/${rideId}/cash-payment`) as unknown as Response<{ payment: CashPayment }>;
    return result.data.payment;
  },
  getSos: async (rideId: string) => {
    const result = await axiosClient.get(`/rides/${rideId}/sos`) as unknown as Response<{ request: SosRequest | null }>;
    return result.data.request;
  },
  sendSos: async (rideId: string, location?: Coordinates) => {
    const result = await axiosClient.post(`/rides/${rideId}/sos`, { location }) as unknown as Response<{
      request: SosRequest;
      emergencyContacts?: Array<{ name: string; phoneNumber: string }>;
      autoShareSos?: boolean;
      shareToken?: string | null;
    }>;
    return result.data.request;
  },
  sendSosDetailed: async (rideId: string, location?: Coordinates) => {
    const result = await axiosClient.post(`/rides/${rideId}/sos`, { location }) as unknown as Response<{
      request: SosRequest;
      emergencyContacts?: Array<{ name: string; phoneNumber: string }>;
      autoShareSos?: boolean;
      shareToken?: string | null;
    }>;
    return result.data;
  },
  listSos: async () => {
    const result = await axiosClient.get('/admin/sos') as unknown as Response<{ requests: AdminSosRequest[] }>;
    return result.data.requests;
  },
  reviewSos: (id: string) => axiosClient.patch(`/admin/sos/${id}/review`),
};
