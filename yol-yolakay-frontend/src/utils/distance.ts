import type { Coordinates } from '../types';

/**
 * Calculates the great-circle distance between two points in kilometers using the Haversine formula
 */
export function calculateDistanceKm(point1: Coordinates, point2: Coordinates): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((point2.lat - point1.lat) * Math.PI) / 180;
  const dLng = ((point2.lng - point1.lng) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((point1.lat * Math.PI) / 180) *
      Math.cos((point2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10;
}

/**
 * Estimates drive duration in hours & minutes assuming ~70 km/h average intercity speed
 */
export function estimateDriveDuration(distanceKm: number): string {
  if (distanceKm <= 0) return '0 daq';

  const totalMinutes = Math.round((distanceKm / 70) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} daqiqa`;
  }
  if (minutes === 0) {
    return `${hours} soat`;
  }
  return `${hours} soat ${minutes} daq`;
}

/**
 * Calculates recommended price range based on distance in km
 */
export function calculateRecommendedPrice(distanceKm: number, dropoffType: 'city_center' | 'exact_address' = 'city_center'): {
  minPrice: number;
  maxPrice: number;
  recommended: number;
} {
  // Base rate ~ 200 so'm per km + base fee
  const basePrice = Math.max(30000, Math.round((distanceKm * 220) / 1000) * 1000);
  const multiplier = dropoffType === 'exact_address' ? 1.2 : 1.0;

  const recommended = Math.round((basePrice * multiplier) / 1000) * 1000;
  const minPrice = Math.max(20000, Math.round((recommended * 0.85) / 1000) * 1000);
  const maxPrice = Math.round((recommended * 1.2) / 1000) * 1000;

  return { minPrice, maxPrice, recommended };
}
