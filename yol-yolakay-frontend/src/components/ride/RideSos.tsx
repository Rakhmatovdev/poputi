import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { rideSupportApi } from '../../api/rideSupportApi';
import { useGeolocation } from '../../hooks/useGeolocation';
import Button from '../common/Button';

export default function RideSos({ rideId }: { rideId: string }) {
  const { t } = useTranslation();
  const { lat, lng } = useGeolocation();
  const queryClient = useQueryClient();
  const [sosContacts, setSosContacts] = useState<Array<{ name: string; phoneNumber: string }>>([]);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const queryKey = ['rideSos', rideId];
  const request = useQuery({
    queryKey,
    queryFn: () => rideSupportApi.getSos(rideId),
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  });
  const submit = useMutation({
    mutationFn: () => rideSupportApi.sendSosDetailed(rideId, lat != null && lng != null ? { lat, lng } : undefined),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data.request);
      if (data.emergencyContacts?.length) setSosContacts(data.emergencyContacts);
      if (data.shareToken) setShareToken(data.shareToken);
    },
  });

  const trackUrl = shareToken ? `${window.location.origin}/track/${shareToken}` : window.location.href;
  const sosAlertText = `SOS! Yo'l-Yo'lakay safarimda yordam kerak. Jonli kuzatuv: ${trackUrl}`;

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
      {sosContacts.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {sosContacts.map((c) => (
            <a
              key={c.phoneNumber}
              href={`sms:${c.phoneNumber}?body=${encodeURIComponent(sosAlertText)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-bold"
            >
              <Share2 size={13} />
              <span>{c.name} ga SOS SMS</span>
            </a>
          ))}
        </div>
      )}
      {submit.isError && <p role="alert" className="text-sm text-[var(--danger)]">{t('pilot.sos.error')}</p>}
    </div>
  );
}
