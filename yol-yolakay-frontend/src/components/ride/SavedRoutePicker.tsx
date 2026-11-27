import { Bookmark, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { emptySavedRoutes, useSavedRoutes, type RouteDraft } from '../../store/savedRoutes';

export default function SavedRoutePicker({ disabled, select }: {
  disabled?: boolean;
  select: (route: RouteDraft) => void;
}) {
  const { t } = useTranslation();
  const accountId = useAuthStore((state) => state.user?._id ?? '');
  const routes = useSavedRoutes((state) => state.byAccount[accountId] ?? emptySavedRoutes);
  const remove = useSavedRoutes((state) => state.remove);
  if (!routes.length) return null;

  return (
    <details className="rounded-xl border border-[var(--border)] bg-[var(--surface-1)]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold">
        <Bookmark size={17} className="text-[var(--accent)]" aria-hidden="true" />
        <span className="flex-1">{t('ridesUx.saved')}</span>
        <span className="text-[var(--text-secondary)]">{routes.length}</span>
      </summary>
      <ul className="max-h-56 overflow-y-auto border-t border-[var(--border)]">
        {routes.map((route) => {
          const label = `${route.start.address} → ${route.end.address}`;
          return (
            <li key={route.id} className="flex min-w-0 items-stretch gap-1 border-b border-[var(--border)] last:border-b-0">
              <button type="button" disabled={disabled} onClick={() => select(route)}
                className="min-h-12 min-w-0 flex-1 break-words px-3 py-2 text-left text-xs font-semibold disabled:opacity-50">
                {label}
              </button>
              <button type="button" onClick={() => remove(accountId, route.id)}
                aria-label={t('ridesUx.removeNamed', { route: label })}
                className="grid min-h-12 w-12 shrink-0 place-items-center text-[var(--text-secondary)]">
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </details>
  );
}
