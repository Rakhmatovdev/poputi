'use strict';

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_SIZE = 200;
const cache = new Map();

function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function geocodeWith2Gis(params) {
  const key = process.env.DGIS_API_KEY;
  if (!key) return null;

  const url = new URL('https://catalog.api.2gis.com/3.0/items/geocode');
  url.search = new URLSearchParams({
    ...params,
    key,
    fields: 'items.point,items.full_address_name',
    page_size: '5',
    ...(process.env.DGIS_REGION_ID && { region_id: process.env.DGIS_REGION_ID }),
  });

  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  const { meta, result } = await response.json();
  if (response.status === 404 || meta?.code === 404) return [];
  if (!response.ok || meta?.code !== 200) return null;
  return (result?.items || []).flatMap((item) => {
    const address = item.full_address_name || item.address_name || item.name;
    const { lat, lon } = item.point || {};
    return address && Number.isFinite(lat) && Number.isFinite(lon)
      ? [{ address, coords: { lat, lng: lon } }]
      : [];
  });
}

async function geocodeWithNominatim(params) {
  const headers = {
    'User-Agent': 'YolYolakayApp/1.0 (+https://yolyolakay.uz)',
    'Accept-Language': 'uz,ru,en',
  };

  if (params.lat !== undefined && params.lon !== undefined) {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.search = new URLSearchParams({
      lat: String(params.lat),
      lon: String(params.lon),
      format: 'jsonv2',
    });
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const data = await response.json();
    const lat = Number(data?.lat ?? params.lat);
    const lng = Number(data?.lon ?? params.lon);
    return data?.display_name
      ? [{ address: data.display_name, coords: { lat, lng } }]
      : [];
  }

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({
    q: String(params.q || ''),
    countrycodes: 'uz',
    format: 'jsonv2',
    limit: '5',
  });
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000) });
  if (!response.ok) return null;
  const items = await response.json();
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    return item.display_name && Number.isFinite(lat) && Number.isFinite(lng)
      ? [{ address: item.display_name, coords: { lat, lng } }]
      : [];
  });
}

async function geocode(params) {
  const cacheKey = JSON.stringify(params);
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const from2Gis = await geocodeWith2Gis(params).catch(() => null);
    if (Array.isArray(from2Gis)) {
      setCached(cacheKey, from2Gis);
      return from2Gis;
    }

    const fromNominatim = await geocodeWithNominatim(params);
    if (Array.isArray(fromNominatim)) {
      setCached(cacheKey, fromNominatim);
      return fromNominatim;
    }
  } catch {
    // Fall through to unified 503 error below
  }

  throw Object.assign(new Error('Address search is unavailable. Select a point on the map.'), { status: 503 });
}

function clearGeocodeCache() {
  cache.clear();
}

module.exports = { geocode, clearGeocodeCache };
