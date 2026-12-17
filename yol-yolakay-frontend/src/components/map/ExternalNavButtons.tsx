import React from 'react';
import { Navigation } from 'lucide-react';
import { openExternalNavigation, type NavProvider } from '../../utils/externalMaps';
import { triggerHaptic } from '../../hooks/useHaptic';

interface ExternalNavButtonsProps {
  lat: number;
  lng: number;
  label?: string;
  compact?: boolean;
}

const PROVIDERS: Array<{ id: NavProvider; title: string; badge: string }> = [
  { id: 'yandex', title: 'Yandex', badge: 'Y' },
  { id: 'google', title: 'Google Maps', badge: 'G' },
  { id: '2gis', title: '2GIS', badge: '2G' },
];

export const ExternalNavButtons: React.FC<ExternalNavButtonsProps> = ({
  lat,
  lng,
  label,
  compact = false,
}) => {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {!compact && (
        <span className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)] mr-1">
          <Navigation size={12} className="text-[var(--accent)]" />
          Navigator:
        </span>
      )}
      {PROVIDERS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => {
            triggerHaptic(12);
            openExternalNavigation({ lat, lng, provider: p.id, label });
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] hover:border-[var(--accent)]/40 text-xs font-semibold text-[var(--text-primary)] transition-colors min-h-[34px]"
        >
          <span className="text-[10px] font-black text-[var(--accent)]">{p.badge}</span>
          <span>{p.title}</span>
        </button>
      ))}
    </div>
  );
};

export default ExternalNavButtons;
