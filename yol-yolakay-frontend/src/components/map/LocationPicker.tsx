import React, { useState } from 'react';
import { MapPin, Navigation, Loader2 } from 'lucide-react';
import { useGeolocation } from '../../hooks/useGeolocation';
import { reverseGeocode } from '../../api/geocodingApi';
import type { Coordinates } from '../../types';

interface LocationPickerProps {
  fromAddress: string;
  toAddress: string;
  onFromChange: (address: string, coords?: Coordinates) => void;
  onToChange: (address: string, coords?: Coordinates) => void;
  onUseMyLocation?: (coords: Coordinates, address: string) => void;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  fromAddress,
  toAddress,
  onFromChange,
  onToChange,
  onUseMyLocation,
}) => {
  const { lat, lng, loading } = useGeolocation();
  const [locating, setLocating] = useState(false);

  const handleUseMyLocation = async () => {
    if (!lat || !lng) return;
    setLocating(true);
    const address = await reverseGeocode({ lat, lng });
    onFromChange(address, { lat, lng });
    onUseMyLocation?.({ lat, lng }, address);
    setLocating(false);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* From input */}
      <div className="relative flex items-center">
        <div className="absolute left-3.5 z-10">
          <div className="w-3 h-3 rounded-full bg-[#FFB020] border-2 border-white shadow" />
        </div>
        <input
          type="text"
          value={fromAddress}
          onChange={(e) => onFromChange(e.target.value)}
          placeholder="Qayerdan"
          className="input-base pl-10 pr-4"
        />
      </div>

      {/* Vertical connector */}
      <div className="flex items-center gap-3 pl-4">
        <div className="w-[3px] h-6 bg-gradient-to-b from-[#FFB020] to-[#101B33] rounded-full" />
        <button
          onClick={handleUseMyLocation}
          disabled={loading || locating || !lat}
          className="flex items-center gap-1.5 text-xs text-[#FFB020] hover:text-[#FFC040] font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {locating ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <Navigation size={12} />
          )}
          Mening joylashuvim
        </button>
      </div>

      {/* To input */}
      <div className="relative flex items-center">
        <div className="absolute left-3.5 z-10">
          <MapPin size={16} className="text-[#101B33]" fill="#101B33" />
        </div>
        <input
          type="text"
          value={toAddress}
          onChange={(e) => onToChange(e.target.value)}
          placeholder="Qayerga"
          className="input-base pl-10 pr-4"
        />
      </div>
    </div>
  );
};

export default LocationPicker;
