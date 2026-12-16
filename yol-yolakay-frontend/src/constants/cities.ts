import type { Coordinates } from '../types';

export const UZBEKISTAN_CITIES = [
  'Toshkent',
  'Samarqand',
  'Buxoro',
  'Andijon',
  "Farg'ona",
  'Namangan',
  'Qashqadaryo',
  'Surxondaryo',
  'Jizzax',
  'Sirdaryo',
  'Navoiy',
  'Xorazm',
  "Qoraqalpog'iston",
] as const;

export const CITY_COORDINATES: Record<string, Coordinates> = {
  Toshkent: { lat: 41.311081, lng: 69.240562 },
  Samarqand: { lat: 39.654167, lng: 66.959722 },
  Buxoro: { lat: 39.774722, lng: 64.428611 },
  Andijon: { lat: 40.78206, lng: 72.34424 },
  "Farg'ona": { lat: 40.386389, lng: 71.786389 },
  Namangan: { lat: 41.001111, lng: 71.668333 },
  Qashqadaryo: { lat: 38.860556, lng: 65.789056 },
  Surxondaryo: { lat: 37.224167, lng: 67.278333 },
  Jizzax: { lat: 40.115833, lng: 67.842222 },
  Sirdaryo: { lat: 40.491509, lng: 68.781077 },
  Navoiy: { lat: 40.084444, lng: 65.379167 },
  Xorazm: { lat: 41.55, lng: 60.633333 },
  "Qoraqalpog'iston": { lat: 42.453056, lng: 59.610278 },
};
