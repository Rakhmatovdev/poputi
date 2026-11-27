import axiosClient from './axiosClient';
import type { DriverTrip, Ride } from '../types';

type ApiEnvelope<T> = { success: boolean; message?: string; data?: T };
const payload = <T>(res: unknown): T => (res as ApiEnvelope<T>).data as T;

export type CreateDriverTripInput = {
  originCity: string;
  destinationCity: string;
  departureTime: string;
  availableSeats: number;
  pricePerSeat: number;
  exactAddressAvailable: boolean;
  notes?: string;
};

export const driverTripApi = {
  create: (data: CreateDriverTripInput) =>
    axiosClient.post('/driver-trips', data).then((res) => payload<{ trip: DriverTrip }>(res).trip),

  getMyTrips: () =>
    axiosClient.get('/driver-trips/my').then((res) => payload<{ trips: DriverTrip[] }>(res).trips ?? []),

  getMatches: (id: string) =>
    axiosClient
      .get('/driver-trips/' + id + '/matches')
      .then((res) => payload<{ trip: DriverTrip; rides: Ride[] }>(res)),

  cancel: (id: string) =>
    axiosClient.patch('/driver-trips/' + id + '/cancel').then((res) => payload<{ trip: DriverTrip }>(res).trip),
};