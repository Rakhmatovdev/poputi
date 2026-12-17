import axiosClient from './axiosClient';
import type { PaginatedResponse, Ride, RideHistoryStatus, RidePreview } from '../types';

interface RideHistory {
  data: Ride[];
  pagination: { totalPages: number; page: number; total: number };
}

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T; pagination?: unknown };
const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;

export const rideApi = {
  createRide: (data: {
    startPoint: { address: string; location: { coordinates: [number, number] } };
    endPoint: { address: string; location: { coordinates: [number, number] } };
    originCity?: string;
    destinationCity?: string;
    proposedPrice?: number;
    dropoffType: 'city_center' | 'exact_address';
    passengerCount: number;
    notes?: string;
    amenities?: {
      ac?: boolean;
      luggage?: boolean;
      femaleOnly?: boolean;
      nonSmoking?: boolean;
    };
    rideType?: 'passenger' | 'parcel';
    scheduledAt?: string | null;
    parcelDetails?: {
      weightKg?: number;
      description?: string;
      receiverPhone?: string;
    };
  }) => axiosClient.post('/rides', data).then(res => payload<{ ride: Ride }>(res).ride),

  getActiveRide: () => axiosClient.get('/rides/active').then(res => payload<{ ride: Ride | null }>(res)),

  getRideHistory: (page = 1, status?: RideHistoryStatus) =>
    axiosClient.get<unknown, RideHistory>('/rides/history', { params: { page, status, limit: 20 } }),

  cancelRide: (id: string, reason?: string) =>
    axiosClient.patch(`/rides/${id}/cancel`, { reason }).then(res => payload<{ ride: any }>(res).ride),

  getRideById: (id: string) => axiosClient.get(`/rides/${id}`).then(res => payload<{ ride: Ride }>(res).ride),

  getDriverRide: (id: string) =>
    axiosClient.get(`/rides/${id}`).then(res => payload<{ ride: Ride | RidePreview }>(res).ride),

  searchRides: (params: {
    fromAddress?: string;
    toAddress?: string;
    dateFrom?: string;
    dateTo?: string;
    minPrice?: number;
    maxPrice?: number;
    dropoffType?: 'city_center' | 'exact_address';
    page?: number;
    limit?: number;
    status?: string;
  }) => {
    const queryParams = {
      ...params,
      q: params.fromAddress || params.toAddress || undefined,
      startDate: params.dateFrom,
      endDate: params.dateTo,
    };
    return axiosClient.get('/rides/search', { params: queryParams }).then(res => res as any);
  },

  getActiveRides: (params?: { page?: number; limit?: number }) =>
    axiosClient.get<unknown, Pick<PaginatedResponse<RidePreview>, 'data'>>('/rides/active-list', { params }),

  reviewRide: (rideId: string, rating: number, comment?: string) =>
    axiosClient
      .post(`/rides/${rideId}/review`, { rating, ...(comment ? { comment } : {}) })
      .then(res => payload<{ rating: number; comment?: string | null; isReviewed: boolean }>(res)),

  startRide: (id: string) => axiosClient.patch(`/rides/${id}/start`),

  completeRide: (rideId: string) =>
    axiosClient.patch(`/rides/${rideId}/complete`).then(res => payload<{ ride: any }>(res).ride),

  markArrived: (rideId: string) =>
    axiosClient.patch(`/rides/${rideId}/arrived`).then(res => payload<{ arrivedAt: string }>(res)),

  getPriceEstimate: (params: {
    originLat?: number;
    originLng?: number;
    destLat?: number;
    destLng?: number;
    originCity?: string;
    destinationCity?: string;
    dropoffType?: 'city_center' | 'exact_address';
    passengerCount?: number;
  }) =>
    axiosClient
      .get('/rides/price-estimate', { params })
      .then(res =>
        payload<{
          estimate: {
            distanceKm: number | null;
            sampleCount: number;
            recommendedPrice: number;
            estimatedMin: number;
            estimatedMax: number;
          };
        }>(res).estimate
      ),

  uploadChatImage: (rideId: string, file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return axiosClient
      .post(`/rides/${rideId}/chat-image`, formData)
      .then(res => payload<{ imageUrl: string }>(res).imageUrl);
  },

  getPublicTrack: (token: string) =>
    axiosClient.get(`/rides/public/track/${token}`).then(res => payload<{ track: any }>(res).track),
};
