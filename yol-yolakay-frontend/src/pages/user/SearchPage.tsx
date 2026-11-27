import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Navigation, MapPin, Search as SearchIcon, Filter, RefreshCw } from 'lucide-react';
import { rideApi } from '../../api/rideApi';
import { UZBEKISTAN_CITIES } from '../../constants/cities';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import Badge from '../../components/common/Badge';

const SearchPage: React.FC = () => {
  const { t } = useTranslation();
  const [address, setAddress] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedCity, setSelectedCity] = useState('');

  const { data: searchResults, isLoading, refetch } = useQuery({
    queryKey: ['searchRides', address, selectedCity, fromDate, toDate, minPrice, maxPrice],
    queryFn: () =>
      rideApi.searchRides({
        fromAddress: selectedCity || address,
        dateFrom: fromDate || undefined,
        dateTo: toDate || undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
      }),
    enabled: false,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    refetch();
  };

  const handleReset = () => {
    setAddress('');
    setFromDate('');
    setToDate('');
    setMinPrice('');
    setMaxPrice('');
    setSelectedCity('');
  };

  const rides = (searchResults as any)?.data || [];

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">
          {t('admin.search.title')}
        </h2>
        {(address || selectedCity || fromDate || minPrice) && (
          <button
            type="button"
            onClick={handleReset}
            className="text-xs text-[var(--accent)] font-semibold flex items-center gap-1 hover:underline"
          >
            <RefreshCw size={13} />
            <span>Tozalash</span>
          </button>
        )}
      </div>

      {/* City Chips */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wide">Mashhur Shaharlar</p>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {UZBEKISTAN_CITIES.slice(0, 10).map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => {
                const next = city === selectedCity ? '' : city;
                setSelectedCity(next);
                setAddress(next);
              }}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                selectedCity === city
                  ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                  : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)]/30'
              }`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSearch} className="space-y-4 p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
        <Input
          label="Manzil yoki Shahar"
          placeholder="Toshkent, Samarkand, sh..."
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            label="Min narx (so'm)"
            placeholder="30000"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
          />
          <Input
            type="number"
            label="Max narx (so'm)"
            placeholder="150000"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Input
            type="date"
            label="Boshlanish sanasi"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
          <Input
            type="date"
            label="Tugash sanasi"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>

        <Button type="submit" variant="primary" className="w-full py-3 rounded-xl font-bold flex items-center justify-center gap-2">
          <SearchIcon size={16} />
          <span>Safarlarni Qidirish</span>
        </Button>
      </form>

      {isLoading ? (
        <Loader />
      ) : (
        <div className="space-y-4">
          {searchResults && rides.length === 0 && (
            <div className="text-center text-xs text-[var(--text-secondary)] py-10 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl">
              <Filter size={24} className="mx-auto mb-2 opacity-50" />
              <p className="font-bold">Hech qanday safar topilmadi</p>
              <p className="text-[11px] opacity-75 mt-1">Qidiruv parametrlarini o'zgartirib ko'ring</p>
            </div>
          )}

          {rides.map((ride: any) => (
            <div key={ride._id} className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
              <div className="flex justify-between items-center mb-3">
                <Badge status={ride.status} />
                <span className="text-xs text-[var(--text-secondary)] font-medium">
                  {new Date(ride.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="space-y-2 mb-3">
                <div className="flex items-start gap-2">
                  <Navigation size={14} className="text-[var(--success)] mt-0.5" />
                  <p className="text-xs font-medium truncate">{ride.startPoint.address}</p>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin size={14} className="text-rose-500 mt-0.5" />
                  <p className="text-xs font-medium truncate">{ride.endPoint.address}</p>
                </div>
              </div>
              <div className="flex justify-between items-center pt-3 border-t border-[var(--border)]">
                <span className="text-xs text-[var(--text-secondary)]">{ride.passengerCount} yo'lovchi</span>
                <span className="text-sm font-bold text-[var(--accent)]">{ride.proposedPrice.toLocaleString()} so'm</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SearchPage;
