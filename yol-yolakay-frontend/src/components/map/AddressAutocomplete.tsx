import React, { useState, useEffect, useRef } from 'react';
import { Loader2, MapPin, Search, X } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useDebounce } from '../../hooks/useDebounce';
import type { Coordinates } from '../../types';

interface PlaceSuggestion {
  address: string;
  lat: number;
  lng: number;
}

interface AddressAutocompleteProps {
  placeholder?: string;
  onSelect: (place: { address: string; coords: Coordinates }) => void;
}

export const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  placeholder = 'Manzil yozing (masalan: Chilonzor 9, Registon)...',
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const debouncedQuery = useDebounce(query.trim(), 400);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (debouncedQuery.length < 3) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    axiosClient
      .get('/geocoding/search', { params: { q: debouncedQuery } })
      .then((res: any) => {
        if (cancelled) return;
        const places: PlaceSuggestion[] = (res?.data?.places ?? [])
          .map((p: any) => ({
            address: p.address || p.display_name || '',
            lat: Number(p.coords?.lat ?? p.lat),
            lng: Number(p.coords?.lng ?? p.lng ?? p.lon),
          }))
          .filter((p: PlaceSuggestion) => p.address && Number.isFinite(p.lat) && Number.isFinite(p.lng));
        setResults(places);
        setIsOpen(places.length > 0);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search size={15} className="absolute left-3 text-[var(--text-secondary)] pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          className="input-base !pl-9 !pr-8 !py-2 !text-xs !min-h-[38px]"
        />
        {loading ? (
          <Loader2 size={14} className="absolute right-3 animate-spin text-[var(--accent)]" />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setIsOpen(false);
            }}
            className="absolute right-2.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X size={14} />
          </button>
        ) : null}
      </div>

      {isOpen && results.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-1.5 z-50 max-h-52 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-1)] shadow-xl divide-y divide-[var(--border)]">
          {results.map((place, idx) => (
            <li key={`${place.lat}-${place.lng}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  onSelect({
                    address: place.address,
                    coords: { lat: place.lat, lng: place.lng },
                  });
                  setQuery('');
                  setIsOpen(false);
                }}
                className="w-full px-3 py-2.5 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--surface-2)] flex items-start gap-2 transition-colors"
              >
                <MapPin size={14} className="text-[var(--accent)] shrink-0 mt-0.5" />
                <span className="line-clamp-2 leading-snug">{place.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default AddressAutocomplete;
