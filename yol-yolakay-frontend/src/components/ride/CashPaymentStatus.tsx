import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { rideSupportApi } from '../../api/rideSupportApi';
import type { CashPayment } from '../../types';
import Button from '../common/Button';

export default function CashPaymentStatus({ rideId, payment, driver = false }: {
  rideId: string;
  payment?: CashPayment | null;
  driver?: boolean;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const confirmation = useMutation({
    mutationFn: () => rideSupportApi.confirmCash(rideId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['driverRideHistory'] }),
  });
  const received = payment || confirmation.data;
  const label = received ? 'received' : payment === null ? 'pending' : 'unknown';

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <span role="status">{t('pilot.cash.' + label)}</span>
      {driver && !received && (
        <Button type="button" size="sm" loading={confirmation.isPending} onClick={() => confirmation.mutate()}>
          {t('pilot.cash.confirm')}
        </Button>
      )}
      {confirmation.isError && <p role="alert" className="text-[var(--danger)]">{t('pilot.cash.error')}</p>}
    </div>
  );
}
