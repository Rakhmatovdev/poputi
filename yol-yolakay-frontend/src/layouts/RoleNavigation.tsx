import type { LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { triggerHaptic } from '../hooks/useHaptic';

export default function RoleNavigation({ label, items }: {
  label: string;
  items: { path: string; label: string; icon: LucideIcon; related?: string[] }[];
}) {
  const { pathname } = useLocation();

  return (
    <nav className="journey-nav" aria-label={label}>
      {items.map(({ path, label, icon: Icon, related = [] }) => {
        const current = pathname === path || related.some((prefix) => pathname.startsWith(prefix));
        return (
          <Link key={path} to={path} aria-current={current ? 'page' : undefined} onClick={() => triggerHaptic(12)}>
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
