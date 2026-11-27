import React from 'react';
import { clsx } from 'clsx';
import type { RideStatus } from '../../types';

interface BadgeProps {
  status: RideStatus | 'approved' | 'online' | 'offline' | string;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

const statusConfig: Record<string, { label: string; className: string; dot: string }> = {
  pending: {
    label: 'Kutilmoqda',
    className: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
    dot: 'bg-gray-400',
  },
  offered: {
    label: 'Taklif berilgan',
    className: 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300',
    dot: 'bg-blue-500',
  },
  accepted: {
    label: 'Qabul qilingan',
    className: 'bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-300',
    dot: 'bg-green-500',
  },
  in_progress: {
    label: "Yo'lda",
    className: 'bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  completed: {
    label: 'Yakunlangan',
    className: 'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300',
    dot: 'bg-[#00C2A8]',
  },
  cancelled: {
    label: 'Bekor qilingan',
    className: 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300',
    dot: 'bg-red-500',
  },
  approved: {
    label: 'Tasdiqlangan',
    className: 'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300',
    dot: 'bg-[#00C2A8]',
  },
  online: {
    label: 'Online',
    className: 'bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300',
    dot: 'bg-[#00C2A8] animate-pulse-dot',
  },
  offline: {
    label: 'Offline',
    className: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
    dot: 'bg-gray-400',
  },
};

export const Badge: React.FC<BadgeProps> = ({ status, size = 'sm', className, label }) => {
  const config = statusConfig[status] || {
    label: status,
    className: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
    dot: 'bg-gray-400',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md font-medium',
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
        config.className,
        className
      )}
    >
      <span className={clsx('w-1.5 h-1.5 rounded-full', config.dot)} />
      {label || config.label}
    </span>
  );
};

export default Badge;
