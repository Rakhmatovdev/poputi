import axiosClient from './axiosClient';
import type { Coordinates } from '../types';

type Place = { address: string; coords: Coordinates };

export async function forwardGeocode(query: string): Promise<Place | null> {
  if (query.trim().length < 3) return null;
  const result = await axiosClient.get('/geocoding/search', { params: { q: query } })
    .catch(() => null) as { data: { places: Place[] } } | null;
  return result?.data.places[0] ?? null;
}

export async function reverseGeocode(coords: Coordinates): Promise<string> {
  const result = await axiosClient.get('/geocoding/reverse', { params: coords })
    .catch(() => null) as { data: { address: string | null } } | null;
  return result?.data.address || `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;
}
