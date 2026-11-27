import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, ChevronDown, Users, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Badge from '../common/Badge';
import type { Ride } from '../../types';

interface RideCardProps {
  ride: Ride;
  onClick?: () => void;
  actionButton?: React.ReactNode;
}

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Hozir';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  return new Date(date).toLocaleDateString('uz-UZ');
}

function formatPrice(price: number): string {
  return new Intl.NumberFormat('uz-UZ').format(price);
}

export const RideCard: React.FC<RideCardProps> = ({ ride, onClick, actionButton }) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      layout
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      onClick={onClick || (() => setExpanded(!expanded))}
      className="card p-4 cursor-pointer select-none"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          {/* Route */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-[#FFB020] shrink-0" />
              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                {ride.startPoint.address}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <MapPin size={10} className="text-[#101B33] dark:text-white shrink-0 ml-0.5" fill="currentColor" />
              <p className="text-sm text-[var(--text-secondary)] truncate">
                {ride.endPoint.address}
              </p>
            </div>
          </div>
        </div>

        <Badge status={ride.status} />
      </div>

      {/* Info row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {/* Price */}
          <div>
            <p className="text-xl font-bold text-[#FFB020] font-display">
              {formatPrice(ride.proposedPrice)}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{t('common.sum')}</p>
          </div>

          {/* Passengers */}
          <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <Users size={14} />
            <span className="text-sm">{ride.passengerCount}</span>
          </div>

          {/* Time */}
          <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <Clock size={14} />
            <span className="text-xs">{timeAgo(ride.createdAt)}</span>
          </div>
        </div>

        {!actionButton && (
          <ChevronDown
            size={18}
            className={`text-[var(--text-secondary)] transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        )}
        {actionButton}
      </div>

      {/* Expanded details */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-3 mt-3 border-t border-[var(--border)]">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[var(--text-secondary)] text-xs mb-1">Yo'lovchilar</p>
                  <p className="font-medium text-[var(--text-primary)]">
                    {ride.passengerCount} kishi
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)] text-xs mb-1">Taklif narxi</p>
                  <p className="font-medium text-[#FFB020]">
                    {formatPrice(ride.proposedPrice)} so&apos;m
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default RideCard;
