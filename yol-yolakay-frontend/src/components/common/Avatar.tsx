import React from 'react';
import { clsx } from 'clsx';

interface AvatarProps {
  src?: string;
  firstName?: string;
  lastName?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  className?: string;
  showRing?: boolean;
}

const sizeClasses = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const dotSizes = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

// Deterministic color from name for unique avatar colors
function getAvatarColor(name: string): { bg: string; text: string } {
  const colors = [
    { bg: 'rgba(255,107,26,0.12)', text: '#ff6b1a' },
    { bg: 'rgba(59,130,246,0.12)', text: '#3b82f6' },
    { bg: 'rgba(16,185,129,0.12)', text: '#10b981' },
    { bg: 'rgba(139,92,246,0.12)', text: '#8b5cf6' },
    { bg: 'rgba(236,72,153,0.12)', text: '#ec4899' },
    { bg: 'rgba(245,158,11,0.12)', text: '#f59e0b' },
    { bg: 'rgba(14,165,233,0.12)', text: '#0ea5e9' },
  ];
  const idx = (name.charCodeAt(0) || 0) % colors.length;
  return colors[idx];
}

function getInitials(firstName?: string, lastName?: string): string {
  return (firstName?.[0]?.toUpperCase() || '') + (lastName?.[0]?.toUpperCase() || '') || '?';
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  firstName,
  lastName,
  size = 'md',
  isOnline,
  className,
  showRing = false,
}) => {
  const initials = getInitials(firstName, lastName);
  const colors = getAvatarColor(firstName || 'U');

  return (
    <div className={clsx('relative inline-flex shrink-0', className)}>
      <div
        className={clsx(
          'flex items-center justify-center overflow-hidden rounded-full font-bold transition-all duration-200',
          showRing && 'ring-2 ring-offset-1 ring-[var(--accent)]/60 ring-offset-[var(--surface-1)]',
          sizeClasses[size]
        )}
        style={!src ? { background: colors.bg, color: colors.text, border: `1.5px solid ${colors.text}25` } : undefined}
      >
        {src ? (
          <img
            src={src}
            alt={(firstName || '') + ' ' + (lastName || '')}
            className="h-full w-full object-cover"
          />
        ) : (
          <span style={{ color: colors.text }}>{initials}</span>
        )}
      </div>
      {isOnline !== undefined && (
        <span
          className={clsx(
            'absolute bottom-0 right-0 rounded-full border-2 border-[var(--surface-1)] transition-colors',
            dotSizes[size],
            isOnline ? 'bg-emerald-500' : 'bg-slate-400'
          )}
          style={isOnline ? { boxShadow: '0 0 6px rgba(16,185,129,0.6)' } : undefined}
        />
      )}
    </div>
  );
};

export default Avatar;