import axiosClient from './axiosClient';
import type { Offer } from '../types';

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T };
const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;

export const offerApi = {
  createOffer: (data: {
    rideId: string;
    offeredPrice: number;
    availableSeats: number;
    message?: string;
    driverTripId?: string;
  }) => axiosClient.post('/offers', data).then(res => payload<{ offer: any }>(res).offer),

  getOffersByRide: (rideId: string) =>
    axiosClient.get(`/offers/ride/${rideId}`).then(res => payload<{ offers: Offer[] }>(res).offers ?? []),

  acceptOffer: (id: string) => axiosClient.patch(`/offers/${id}/accept`).then(res => payload<{ offer: any }>(res).offer),

  rejectOffer: (id: string) => axiosClient.patch(`/offers/${id}/reject`).then(res => payload<{ offer: any }>(res).offer),

  getMyOffers: (page = 1, limit = 20) =>
    axiosClient.get(`/offers/my?page=${page}&limit=${limit}`).then(res => res as any),

  cancelOffer: (id: string) => axiosClient.patch(`/offers/${id}/cancel`).then(res => payload(res)),
};
