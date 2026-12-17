import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Filter, MapPin, Navigation } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useToast } from '../../components/common/useToast';
import AdminPage from '../../components/admin/AdminPage';
import AdminDataTable from '../../components/admin/AdminDataTable';
import AdminPagination from '../../components/admin/AdminPagination';

const rideStatuses = ['pending', 'offered', 'accepted', 'in_progress', 'completed', 'cancelled'];
const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

const AdminRides: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});
  const [actionRideId, setActionRideId] = useState<string | null>(null);

  const rideParams = { page, limit: 20, status: status || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined };
  const { data: ridesResponse, isLoading, isError, error } = useQuery({ queryKey: ['adminRidesList', rideParams], queryFn: () => adminApi.getRides(rideParams) });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      adminApi.updateRideStatus(id, { status: nextStatus, reason: 'Admin panel correction' }),
    onMutate: ({ id }) => setActionRideId(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminRidesList'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      showToast('Safar statusi yangilandi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Safar statusi yangilanmadi'), 'error'),
    onSettled: () => setActionRideId(null),
  });

  const rides = (ridesResponse as any)?.data || [];
  const pagination = (ridesResponse as any)?.pagination || { totalPages: 1, page: 1, total: rides.length };
  const currentPage = pagination.page || page;

  const resetFilters = () => { setStatus(''); setDateFrom(''); setDateTo(''); setPage(1); };

  return (
    <AdminPage
      title="Safarlar boshqaruvi"
      subtitle="Safarlarni filtrlash, tafsilotlarini ko'rish va operatsion statusni tuzatish."
      meta={<>Jami: <span className="font-bold text-[var(--text-primary)]">{pagination.total ?? rides.length}</span></>}
    >
      <div className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl glass">
        <div className="grid grid-cols-1 md:grid-cols-[180px_1fr_1fr_auto] gap-3 items-end">
          <label className="flex flex-col gap-1.5"><span className="text-sm font-medium text-[var(--text-secondary)]">Status</span><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-base"><option value="">Barcha statuslar</option>{rideStatuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <Input type="date" label="Boshlanish sanasi" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} leftIcon={<Calendar size={15} />} />
          <Input type="date" label="Tugash sanasi" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} leftIcon={<Calendar size={15} />} />
          <Button type="button" size="sm" variant="secondary" onClick={resetFilters} leftIcon={<Filter size={15} />} className="h-10">Tozalash</Button>
        </div>
      </div>

      <AdminDataTable columns={["Yo'lovchi", 'Haydovchi', "Yo'nalish", 'Narx', 'Status', 'Sana', 'Amallar']} emptyMessage="Safar topilmadi." isEmpty={rides.length === 0} isLoading={isLoading} errorMessage={isError ? getErrorMessage(error, 'Safarlar yuklanmadi') : undefined}>
        {rides.map((r: any) => {
          const driver = r.acceptedOffer?.driver;
          const acceptedPrice = r.acceptedOffer?.offeredPrice ?? r.proposedPrice;
          const nextStatus = statusDrafts[r._id] || r.status;
          return (
            <tr key={r._id} className="hover:bg-[var(--surface-2)]/30 transition-colors align-top">
              <td className="p-4 font-semibold whitespace-nowrap">{r.passenger?.firstName ? `${r.passenger.firstName} ${r.passenger.lastName || ''}` : "Yo'lovchi"}<div className="text-[10px] text-[var(--text-secondary)] font-mono mt-1">{r.passenger?.phoneNumber}</div></td>
              <td className="p-4 font-semibold whitespace-nowrap">{driver?.firstName ? `${driver.firstName} ${driver.lastName || ''}` : '-'}<div className="text-[10px] text-[var(--text-secondary)] font-mono mt-1">{driver?.phoneNumber}</div></td>
              <td className="p-4 min-w-[260px]"><div className="space-y-2"><div className="flex items-start gap-2"><Navigation size={14} className="text-[var(--success)] mt-0.5 shrink-0" /><span className="text-xs font-semibold">{r.startPoint?.address}</span></div><div className="flex items-start gap-2"><MapPin size={14} className="text-rose-500 mt-0.5 shrink-0" /><span className="text-xs font-semibold">{r.endPoint?.address}</span></div></div></td>
              <td className="p-4 font-mono font-bold text-[var(--accent)] whitespace-nowrap">{Number(acceptedPrice || 0).toLocaleString()} so'm<div className="text-[10px] text-[var(--text-secondary)] font-normal mt-1">{r.passengerCount || 1} yo'lovchi</div></td>
              <td className="p-4"><Badge status={r.status} /></td>
              <td className="p-4 text-[var(--text-secondary)] text-xs whitespace-nowrap">{new Date(r.createdAt).toLocaleString()}</td>
              <td className="p-4">
                <div className="flex justify-end gap-2 min-w-[220px]">
                  <select value={nextStatus} onChange={(e) => setStatusDrafts({ ...statusDrafts, [r._id]: e.target.value })} className="input-base h-9 py-1 text-xs" disabled={actionRideId === r._id}>
                    {rideStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                  <Button type="button" size="sm" variant="primary" disabled={nextStatus === r.status} loading={actionRideId === r._id && updateStatusMutation.isPending} onClick={() => updateStatusMutation.mutate({ id: r._id, nextStatus })} className="px-3 py-1.5 text-xs rounded-lg">
                    Saqlash
                  </Button>
                </div>
              </td>
            </tr>
          );
        })}
      </AdminDataTable>

      <AdminPagination page={currentPage} totalPages={pagination.totalPages} onPageChange={setPage} />
    </AdminPage>
  );
};

export default AdminRides;

