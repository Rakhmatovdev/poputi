import React from 'react';
import { RefreshCw } from 'lucide-react';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  disabled?: boolean;
}

/**
 * PullToRefresh wrapper component.
 * Wrap any page content to enable pull-down to refresh on mobile.
 */
const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children, disabled = false }) => {
  const { pullProgress, isRefreshing } = usePullToRefresh({ onRefresh, disabled });

  return (
    <div className="relative">
      {/* Pull indicator */}
      <div
        className="flex items-center justify-center overflow-hidden transition-all duration-200"
        style={{
          height: isRefreshing ? 48 : `${(pullProgress / 100) * 48}px`,
          opacity: pullProgress > 20 || isRefreshing ? 1 : 0,
        }}
      >
        <div
          className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]"
          style={{ transform: `rotate(${isRefreshing ? 0 : (pullProgress / 100) * 360}deg)` }}
        >
          <RefreshCw
            size={16}
            className={`text-[var(--accent)] ${isRefreshing ? 'animate-spin' : ''}`}
          />
          <span className="text-[10px]">{isRefreshing ? 'Yangilanmoqda...' : 'Yangilash uchun torting'}</span>
        </div>
      </div>
      {children}
    </div>
  );
};

export default PullToRefresh;
