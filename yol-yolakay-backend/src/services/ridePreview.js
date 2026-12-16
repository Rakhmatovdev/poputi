'use strict';

// Older requests may have an address but no separate city. Infer only these
// public route labels from legacy addresses.
const cityNames = [
  'Toshkent', 'Samarqand', 'Buxoro', 'Andijon', "Farg'ona", 'Namangan', 'Qashqadaryo',
  'Surxondaryo', 'Jizzax', 'Sirdaryo', 'Navoiy', 'Xorazm', "Qoraqalpog'iston",
];
const legacyCityPatterns = cityNames.map((city) => ({
  city,
  pattern: new RegExp(`(?:^|[\\s,])${city.replaceAll("'", "['’‘ʻ]")}(?=$|[\\s,])`, 'i'),
}));

function resolveCity(city, address) {
  return city || legacyCityPatterns.find(({ pattern }) => pattern.test(address || ''))?.city || '';
}

function legacyCityFilter(cityField, addressField, city) {
  const normalizedCity = city.toLowerCase().replace(/[’‘ʻ]/g, "'");
  const legacyCity = legacyCityPatterns.find((entry) => entry.city.toLowerCase() === normalizedCity);
  return legacyCity && { [cityField]: { $in: [null, ''] }, [addressField]: legacyCity.pattern };
}

function toRidePreview(ride) {
  const originCity = resolveCity(ride.originCity, ride.startPoint?.address);
  const destinationCity = resolveCity(ride.destinationCity, ride.endPoint?.address);
  return {
    _id: ride._id,
    originCity,
    destinationCity,
    startPoint: { address: originCity },
    endPoint: { address: destinationCity },
    proposedPrice: ride.proposedPrice,
    dropoffType: ride.dropoffType,
    passengerCount: ride.passengerCount,
    amenities: ride.amenities,
    rideType: ride.rideType || 'passenger',
    parcelDetails: ride.rideType === 'parcel' && ride.parcelDetails
      ? { weightKg: ride.parcelDetails.weightKg, description: ride.parcelDetails.description }
      : undefined,
    status: ride.status,
    scheduledAt: ride.scheduledAt,
    createdAt: ride.createdAt,
    updatedAt: ride.updatedAt,
  };
}

module.exports = { legacyCityFilter, toRidePreview };
