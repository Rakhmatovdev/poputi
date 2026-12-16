import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { rideSupportApi } from '../../api/rideSupportApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import Button from '../common/Button';

export default function RideSos({ rideId }: { rideId: string }) {
  const { t } = useTranslation();
  const { lat, lng } = useGeolocation();
  const queryClient = useQueryClient();
  const queryKey = ['rideSos', rideId];
  const request = useQuery({
    queryKey,
    queryFn: () => rideSupportApi.getSos(rideId),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  const submit = useMutation({
    mutationFn: () => rideSupportApi.sendSos(rideId, lat != null && lng != null ? { lat, lng } : undefined),
    onSuccess: (data) => queryClient.setQueryData(queryKey, data),
  });

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          type="button"
          variant="danger"
          className="min-h-12"
          loading={submit.isPending}
          disabled={Boolean(request.data && !request.data.reviewedAt)}
          leftIcon={<ShieldAlert size={16} />}
          onClick={() => submit.mutate()}
        >
          {t('pilot.sos.send')}
        </Button>
      </div>
      {request.data && (
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          {t(request.data.reviewedAt ? 'pilot.sos.reviewed' : 'pilot.sos.sent')}
        </p>
      )}
      {submit.isError && <p role="alert" className="text-sm text-[var(--danger)]">{t('pilot.sos.error')}</p>}
    </div>
  );
}
