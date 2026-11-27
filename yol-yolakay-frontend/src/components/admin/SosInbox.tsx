import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { rideSupportApi } from '../../api/rideSupportApi';
import Button from '../common/Button';

export default function SosInbox() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const requests = useQuery({ queryKey: ['adminSos'], queryFn: rideSupportApi.listSos, refetchInterval: 5000 });
  const review = useMutation({
    mutationFn: rideSupportApi.reviewSos,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['adminSos'] }),
  });

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-1)] p-4">
      <h2 className="font-bold">{t('pilot.sos.inbox')}</h2>
      {requests.isLoading && <p role="status">{t('common.loading')}</p>}
      {requests.isError && <p role="alert">{t('errors.network')}</p>}
      {requests.data?.length === 0 && <p>{t('pilot.sos.empty')}</p>}
      {review.isError && <p role="alert">{t('errors.network')}</p>}
      {requests.data?.map((request) => (
        <article key={request._id} className="flex flex-wrap items-start justify-between gap-3 border-t border-[var(--border)] pt-3">
          <div className="min-w-0 space-y-1 text-sm">
            <p className="font-semibold">{request.ride?.startPoint?.address} → {request.ride?.endPoint?.address}</p>
            <p>{request.requester?.firstName} {request.requester?.lastName}</p>
            {request.requester?.phoneNumber && <a className="underline" href={`tel:${request.requester.phoneNumber}`}>{request.requester.phoneNumber}</a>}
            <p>{new Date(request.createdAt).toLocaleString()}</p>
            {request.location?.lat != null && request.location.lng != null && (
              <a className="underline" target="_blank" rel="noreferrer"
                href={`https://www.google.com/maps/search/?api=1&query=${request.location.lat},${request.location.lng}`}>
                {t('pilot.sos.location')}
              </a>
            )}
          </div>
          {request.reviewedAt ? <span>{t('pilot.sos.reviewed')}</span> : (
            <Button className="min-h-12" disabled={review.isPending} onClick={() => review.mutate(request._id)}>
              {t('pilot.sos.review')}
            </Button>
          )}
        </article>
      ))}
    </section>
  );
}
