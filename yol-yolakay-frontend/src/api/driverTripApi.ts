import axiosClient from './axiosClient';
import type { DriverTrip, RidePreview } from '../types';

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
  amenities?: {
    ac?: boolean;
    luggage?: boolean;
    femaleOnly?: boolean;
    nonSmoking?: boolean;
  };
  recurrence?: {
    enabled: boolean;
    daysOfWeek: number[];
  };
};

export type PublicDriverTrip = DriverTrip & {
  driver?: {
    _id: string;
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
    avatar?: string;
    isOnline?: boolean;
  };
  driverProfile?: {
    carBrand?: string;
    carColor?: string;
    carNumber?: string;
    carYear?: number;
    totalSeats?: number;
    rating?: number;
    totalRides?: number;
    isApproved?: boolean;
  } | null;
};

export const driverTripApi = {
  create: (data: CreateDriverTripInput) =>
    axiosClient.post('/driver-trips', data).then((res) => payload<{ trip: DriverTrip; createdCount?: number }>(res).trip),

  getMyTrips: () =>
    axiosClient.get('/driver-trips/my').then((res) => payload<{ trips: DriverTrip[] }>(res).trips ?? []),

  getMatches: (id: string) =>
    axiosClient
      .get('/driver-trips/' + id + '/matches')
      .then((res) => payload<{ trip: DriverTrip; rides: RidePreview[] }>(res)),

  getBookings: (id: string) =>
    axiosClient
      .get('/driver-trips/' + id + '/bookings')
      .then((res) => payload<{
        trip: DriverTrip;
        bookings: Array<{ offerId: string; offeredPrice: number; seats: number; ride: any }>;
      }>(res)),

  complete: (id: string) =>
    axiosClient.patch('/driver-trips/' + id + '/complete').then((res) => payload<{ trip: DriverTrip }>(res).trip),

  cancel: (id: string) =>
    axiosClient.patch('/driver-trips/' + id + '/cancel').then((res) => payload<{ trip: DriverTrip }>(res).trip),

  searchPublic: (params?: {
    originCity?: string;
    destinationCity?: string;
    date?: string;
    maxPrice?: number;
    minSeats?: number;
    femaleOnly?: boolean;
  }) =>
    axiosClient
      .get('/driver-trips/public', { params })
      .then((res) => payload<{ trips: PublicDriverTrip[] }>(res).trips ?? []),

  bookTrip: (id: string, data: { seats: number; notes?: string; dropoffType?: 'city_center' | 'exact_address' }) =>
    axiosClient
      .post(`/driver-trips/${id}/book`, data)
      .then((res) => payload<{ ride: any; offer: any; trip: DriverTrip }>(res)),
};
