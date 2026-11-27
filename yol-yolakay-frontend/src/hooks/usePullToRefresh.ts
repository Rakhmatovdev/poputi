import { useRef, useState, useCallback, useEffect } from 'react';

interface UsePullToRefreshOptions {
  onRefresh: () => Promise<void> | void;
  threshold?: number; // px to pull before triggering
  disabled?: boolean;
}

export function usePullToRefresh({
  onRefresh,
  threshold = 70,
  disabled = false,
}: UsePullToRefreshOptions) {
  const startY = useRef<number>(0);
  const [pullProgress, setPullProgress] = useState(0); // 0-100%
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isPulling = useRef(false);

  const handleTouchStart = useCallback(
    (e: TouchEvent) => {
      if (disabled || isRefreshing) return;
      const scrollEl = (e.target as Element)?.closest('[data-scroll-container]') || document.documentElement;
      if (scrollEl.scrollTop > 5) return; // Only trigger at top of page
      startY.current = e.touches[0].clientY;
      isPulling.current = true;
    },
    [disabled, isRefreshing]
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isPulling.current || disabled || isRefreshing) return;
      const delta = e.touches[0].clientY - startY.current;
      if (delta <= 0) {
        setPullProgress(0);
        return;
      }
      // Rubber-band resistance: slows down past 50%
      const resistance = delta > threshold * 0.5 ? 0.4 : 0.7;
      const progress = Math.min(100, (delta * resistance * 100) / threshold);
      setPullProgress(progress);
    },
    [disabled, isRefreshing, threshold]
  );

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling.current) return;
    isPulling.current = false;

    if (pullProgress >= 90 && !isRefreshing) {
      setIsRefreshing(true);
      setPullProgress(100);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullProgress(0);
      }
    } else {
      setPullProgress(0);
    }
  }, [pullProgress, isRefreshing, onRefresh]);

  useEffect(() => {
    const el = document;
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

  return { pullProgress, isRefreshing };
}
