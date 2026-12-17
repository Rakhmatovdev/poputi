import React from 'react';

interface SkeletonCardProps {
  count?: number;
  variant?: 'offer' | 'history' | 'trip' | 'simple';
  className?: string;
}

const ShimmerLine: React.FC<{ w?: string; h?: string; className?: string }> = ({ w = 'w-full', h = 'h-3', className = '' }) => (
  <div className={`${h} ${w} rounded-lg shimmer ${className}`} />
);

const OfferSkeleton: React.FC = () => (
  <div className="p-5 rounded-3xl border border-[var(--border)] bg-[var(--surface-1)] space-y-4">
    {/* Driver row */}
    <div className="flex items-center gap-3">
      <div className="w-14 h-14 rounded-full shimmer shrink-0" />
      <div className="flex-1 space-y-2">
        <ShimmerLine w="w-32" h="h-4" />
        <ShimmerLine w="w-20" h="h-3" />
      </div>
      <div className="flex gap-2">
        <div className="w-10 h-10 rounded-2xl shimmer" />
        <div className="w-10 h-10 rounded-2xl shimmer" />
      </div>
    </div>
    {/* Car info */}
    <div className="h-10 rounded-2xl shimmer" />
    {/* Price + seats */}
    <div className="flex items-end justify-between">
      <div className="space-y-1">
        <ShimmerLine w="w-28" h="h-8" />
        <ShimmerLine w="w-8" h="h-2" />
      </div>
      <div className="w-20 h-10 rounded-2xl shimmer" />
    </div>
    {/* Action buttons */}
    <div className="flex gap-3">
      <div className="flex-1 h-12 rounded-2xl shimmer" />
      <div className="flex-1 h-12 rounded-2xl shimmer" />
    </div>
  </div>
);

const HistorySkeleton: React.FC = () => (
  <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] space-y-3">
    <div className="flex justify-between items-center">
      <div className="w-20 h-5 rounded-full shimmer" />
      <div className="w-24 h-3 rounded-md shimmer" />
    </div>
    <div className="space-y-2 py-1">
      <div className="flex items-center gap-2.5">
        <div className="w-3.5 h-3.5 rounded-full shimmer shrink-0" />
        <ShimmerLine w="w-3/4" h="h-3.5" />
      </div>
      <div className="flex items-center gap-2.5">
        <div className="w-3.5 h-3.5 rounded-full shimmer shrink-0" />
        <ShimmerLine w="w-1/2" h="h-3.5" />
      </div>
    </div>
    <div className="flex justify-between items-center pt-2 border-t border-[var(--border)]/50">
      <ShimmerLine w="w-16" h="h-3" />
      <ShimmerLine w="w-24" h="h-4" />
    </div>
  </div>
);

const SimpleSkeleton: React.FC = () => (
  <div className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl space-y-3">
    <div className="flex justify-between items-center">
      <ShimmerLine w="w-20" h="h-4" />
      <ShimmerLine w="w-16" h="h-3" />
    </div>
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="w-3.5 h-3.5 rounded-full shimmer shrink-0" />
        <ShimmerLine w="w-3/4" h="h-3.5" />
      </div>
      <div className="flex items-center gap-2">
        <div className="w-3.5 h-3.5 rounded-full shimmer shrink-0" />
        <ShimmerLine w="w-1/2" h="h-3.5" />
      </div>
    </div>
    <div className="flex justify-between items-center pt-2 border-t border-[var(--border)]/50">
      <ShimmerLine w="w-16" h="h-3" />
      <ShimmerLine w="w-24" h="h-4" />
    </div>
  </div>
);

const TripSkeleton: React.FC = () => (
  <div className="p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] space-y-3">
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 space-y-2">
        <ShimmerLine w="w-2/3" h="h-4" />
        <ShimmerLine w="w-1/2" h="h-3" />
      </div>
      <div className="w-16 h-6 rounded-full shimmer shrink-0" />
    </div>
    <div className="flex items-center gap-3 pt-1">
      <ShimmerLine w="w-20" h="h-3" />
      <ShimmerLine w="w-24" h="h-3" />
    </div>
    <div className="flex gap-2 pt-2 border-t border-[var(--border)]/50">
      <div className="flex-1 h-9 rounded-xl shimmer" />
      <div className="w-20 h-9 rounded-xl shimmer" />
    </div>
  </div>
);

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ count = 3, variant = 'simple', className = 'space-y-3' }) => {
  const Component =
    variant === 'offer'
      ? OfferSkeleton
      : variant === 'history'
        ? HistorySkeleton
        : variant === 'trip'
          ? TripSkeleton
          : SimpleSkeleton;
  return (
    <div className={className} aria-busy="true" aria-label="Yuklanmoqda">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
          <Component />
        </div>
      ))}
    </div>
  );
};

export default SkeletonCard;
