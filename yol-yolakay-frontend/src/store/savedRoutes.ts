import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Coordinates, Ride } from '../types';

export interface RouteDraft {
  start: { address: string; coords: Coordinates; city?: string };
  end: { address: string; coords: Coordinates; city?: string };
  dropoffType: Ride['dropoffType'];
}

export function draftFromRide(ride: Ride): RouteDraft {
  const [startLng, startLat] = ride.startPoint.location.coordinates;
  const [endLng, endLat] = ride.endPoint.location.coordinates;
  return {
    start: { address: ride.startPoint.address, coords: { lat: startLat, lng: startLng }, city: ride.originCity },
    end: { address: ride.endPoint.address, coords: { lat: endLat, lng: endLng }, city: ride.destinationCity },
    dropoffType: ride.dropoffType,
  };
}

export function routeKey(route: RouteDraft) {
  const pointKey = ({ coords, address, city }: RouteDraft['start']) =>
    [coords.lat.toFixed(5), coords.lng.toFixed(5), address.trim().toLowerCase(), city?.trim().toLowerCase()];
  return JSON.stringify([pointKey(route.start), pointKey(route.end), route.dropoffType]);
}

type SavedRoute = RouteDraft & { id: string };

interface SavedRoutesState {
  byAccount: Record<string, SavedRoute[]>;
  save: (accountId: string, route: RouteDraft) => void;
  remove: (accountId: string, routeId: string) => void;
  clearAccount: (accountId: string) => void;
}

export const emptySavedRoutes: SavedRoute[] = [];

export const useSavedRoutes = create<SavedRoutesState>()(persist((set) => ({
  byAccount: {},
  save: (accountId, route) => set((state) => {
    const id = routeKey(route);
    const others = (state.byAccount[accountId] ?? []).filter((item) => item.id !== id);
    return { byAccount: { ...state.byAccount, [accountId]: [{ ...route, id }, ...others] } };
  }),
  remove: (accountId, routeId) => set((state) => ({
    byAccount: {
      ...state.byAccount,
      [accountId]: (state.byAccount[accountId] ?? []).filter((item) => item.id !== routeId),
    },
  })),
  clearAccount: (accountId) => set((state) => {
    const byAccount = { ...state.byAccount };
    delete byAccount[accountId];
    return { byAccount };
  }),
}), { name: 'yol-saved-routes' }));
