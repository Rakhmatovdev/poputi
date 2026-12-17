import type { QueryClient } from '@tanstack/react-query';
import { rideKeys } from '../api/rideQueries';

const OFFLINE_CACHE_KEY = 'yy_offline_cache_v1';

interface OfflineSnapshot {
  activeRide?: unknown;
  driverOffers?: unknown;
  savedAt: number;
}

export function readOfflineSnapshot(): OfflineSnapshot | null {
  try {
    const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineSnapshot;
    // Expire offline snapshot after 24 hours
    if (!parsed.savedAt || Date.now() - parsed.savedAt > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(OFFLINE_CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeOfflineSnapshot(partial: Partial<OfflineSnapshot>): void {
  try {
    const existing = readOfflineSnapshot() ?? { savedAt: Date.now() };
    const next: OfflineSnapshot = {
      ...existing,
      ...partial,
      savedAt: Date.now(),
    };
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearOfflineSnapshot(): void {
  try {
    localStorage.removeItem(OFFLINE_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hydrateQueryCacheFromOffline(queryClient: QueryClient): void {
  const snapshot = readOfflineSnapshot();
  if (!snapshot) return;

  if (snapshot.activeRide !== undefined) {
    queryClient.setQueryData(rideKeys.active, snapshot.activeRide);
  }
  if (snapshot.driverOffers !== undefined) {
    queryClient.setQueryData(['driverMyOffers'], snapshot.driverOffers);
  }
}

export function attachOfflineCacheSync(queryClient: QueryClient): () => void {
  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    const key = event.query.queryKey;
    if (JSON.stringify(key) === JSON.stringify(rideKeys.active)) {
      writeOfflineSnapshot({ activeRide: event.query.state.data });
    } else if (Array.isArray(key) && key[0] === 'driverMyOffers') {
      writeOfflineSnapshot({ driverOffers: event.query.state.data });
    }
  });
  return unsubscribe;
}
