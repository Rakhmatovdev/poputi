'use strict';

async function geocode(params) {
  const key = process.env.DGIS_API_KEY;
  if (!key) throw Object.assign(new Error('Address search is unavailable'), { status: 503 });

  const url = new URL('https://catalog.api.2gis.com/3.0/items/geocode');
  url.search = new URLSearchParams({
    ...params,
    key,
    fields: 'items.point,items.full_address_name',
    page_size: '5',
    ...(process.env.DGIS_REGION_ID && { region_id: process.env.DGIS_REGION_ID }),
  });

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const { meta, result } = await response.json();
    if (response.status === 404 || meta?.code === 404) return [];
    if (!response.ok || meta?.code !== 200) throw new Error();
    return (result?.items || []).flatMap((item) => {
      const address = item.full_address_name || item.address_name || item.name;
      const { lat, lon } = item.point || {};
      return address && Number.isFinite(lat) && Number.isFinite(lon)
        ? [{ address, coords: { lat, lng: lon } }]
        : [];
    });
  } catch {
    throw Object.assign(new Error('Address search is unavailable. Select a point on the map.'), { status: 503 });
  }
}

module.exports = { geocode };
