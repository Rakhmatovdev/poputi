export type NavProvider = 'yandex' | 'google' | '2gis';

export function buildExternalNavUrl(
  lat: number,
  lng: number,
  provider: NavProvider,
  _label?: string
): string {
  const safeLat = Number(lat).toFixed(6);
  const safeLng = Number(lng).toFixed(6);

  if (provider === 'yandex') {
    return `https://yandex.com/maps/?rtext=~${safeLat},${safeLng}&rtt=auto`;
  }
  if (provider === '2gis') {
    return `https://2gis.uz/directions/points/%7C${safeLng},${safeLat}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${safeLat},${safeLng}&travelmode=driving`;
}

export function openExternalNavigation(options: {
  lat: number;
  lng: number;
  provider?: NavProvider;
  label?: string;
}): void {
  const { lat, lng, provider = 'yandex', label } = options;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return;

  const url = buildExternalNavUrl(lat, lng, provider, label);
  window.open(url, '_blank', 'noopener,noreferrer');
}
