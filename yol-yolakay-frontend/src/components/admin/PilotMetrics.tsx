import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { adminApi } from '../../api/adminApi';
import Button from '../common/Button';

export default function PilotMetrics() {
  const { t, i18n } = useTranslation();
  const metrics = useQuery({
    queryKey: ['adminPilotMetrics'],
    queryFn: adminApi.getPilotMetrics,
    refetchInterval: 60_000,
  });
  const date = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', timeZone: 'Asia/Tashkent' });
  const count = new Intl.NumberFormat(i18n.language);
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0 });
  const seconds = new Intl.NumberFormat(i18n.language, { style: 'unit', unit: 'second' });
  const minutes = new Intl.NumberFormat(i18n.language, { style: 'unit', unit: 'minute', maximumFractionDigits: 1 });
  const formatCount = (value?: number) => value == null ? '—' : count.format(value);
  const formatDuration = (value?: number | null) => {
    if (value == null) return '—';
    return value < 60 ? seconds.format(value) : minutes.format(value / 60);
  };
  const columns = ['week', 'requested', 'withoutOffer', 'p50', 'p90', 'accepted', 'completed'];

  return (
    <section aria-labelledby="pilot-metrics-title" className="min-w-0 space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="pilot-metrics-title" className="font-bold">{t('pilot.metrics.title')}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{t('pilot.metrics.description')}</p>
        </div>
        <Button type="button" variant="secondary" className="min-h-12" loading={metrics.isFetching}
          onClick={() => void metrics.refetch()}>
          {t('pilot.metrics.refresh')}
        </Button>
      </header>
      {metrics.isPending && <p role="status">{t('common.loading')}</p>}
      {metrics.isError && <p role="alert" className="text-sm text-[var(--danger)]">{t('pilot.metrics.error')}</p>}
      {metrics.data && (
        <div role="group" aria-labelledby="pilot-metrics-title" tabIndex={0} className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
            <thead className="bg-[var(--surface-2)] text-[var(--text-secondary)]">
              <tr>
                {columns.map((column) => (
                  <th key={column} scope="col" className="px-3 py-3 font-semibold">{t(`pilot.metrics.${column}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] tabular-nums">
              {metrics.data.map((week) => (
                <tr key={week.from}>
                  <th scope="row" className="whitespace-nowrap px-3 py-3 font-medium">
                    {date.format(new Date(week.from))} – {date.format(new Date(week.to))}
                  </th>
                  <td className="px-3 py-3">{formatCount(week.requested)}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    {formatCount(week.withoutOffer)}
                    {week.requested && week.withoutOffer != null ? (
                      <span className="text-[var(--text-secondary)]"> ({percent.format(week.withoutOffer / week.requested)})</span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">{formatDuration(week.firstOfferP50Seconds)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{formatDuration(week.firstOfferP90Seconds)}</td>
                  <td className="px-3 py-3">{formatCount(week.accepted)}</td>
                  <td className="px-3 py-3">{formatCount(week.completed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
