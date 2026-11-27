import { queryOptions } from '@tanstack/react-query';
import { rideApi } from './rideApi';
import { offerApi } from './offerApi';

export const rideKeys = {
  active: ['activeRide'] as const,
  history: ['rideHistory'] as const,
  detail: (id: string) => ['rideDetails', id] as const,
  offers: (id: string) => ['rideOffers', id] as const,
};

export const activeRideQuery = queryOptions({
  queryKey: rideKeys.active,
  queryFn: rideApi.getActiveRide,
  staleTime: 15_000,
});

export const rideDetailQuery = (id: string) => queryOptions({
  queryKey: rideKeys.detail(id),
  queryFn: () => rideApi.getRideById(id),
  enabled: Boolean(id),
});

export const rideOffersQuery = (id: string) => queryOptions({
  queryKey: rideKeys.offers(id),
  queryFn: () => offerApi.getOffersByRide(id),
  enabled: Boolean(id),
});
