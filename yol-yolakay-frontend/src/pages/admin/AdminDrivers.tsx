import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, Search, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useToast } from '../../components/common/useToast';
import AdminPage from '../../components/admin/AdminPage';
import AdminDataTable from '../../components/admin/AdminDataTable';
import AdminPagination from '../../components/admin/AdminPagination';

const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

const AdminDrivers: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [approval, setApproval] = useState('');
  const [page, setPage] = useState(1);
  const [actionDriverId, setActionDriverId] = useState<string | null>(null);

  const driverParams = { search: search || undefined, isApproved: approval === '' ? undefined : approval === 'approved', page, limit: 20 };
  const { data: driversResponse, isLoading, isError, error } = useQuery({ queryKey: ['adminDrivers', driverParams], queryFn: () => adminApi.getDrivers(driverParams) });

  const approveMutation = useMutation({
    mutationFn: adminApi.approveDriver,
    onMutate: (id) => setActionDriverId(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminDrivers'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      showToast('Haydovchi tasdiqlandi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Haydovchini tasdiqlash bajarilmadi'), 'error'),
    onSettled: () => setActionDriverId(null),
  });

  const rejectMutation = useMutation({
    mutationFn: adminApi.rejectDriver,
    onMutate: (id) => setActionDriverId(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminDrivers'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      showToast('Haydovchi rad etildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Haydovchini rad etish bajarilmadi'), 'error'),
    onSettled: () => setActionDriverId(null),
  });

  const driverList = (driversResponse as any)?.data || [];
  const pagination = (driversResponse as any)?.pagination || { totalPages: 1, page: 1, total: driverList.length };
  const currentPage = pagination.page || page;

  return (
    <AdminPage
      title={t('admin.drivers.title')}
      subtitle="Haydovchi profillarini qidirish, approval holatini boshqarish va nazorat qilish."
      meta={<>Jami: <span className="font-bold text-[var(--text-primary)]">{pagination.total ?? driverList.length}</span></>}
    >
      <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-3">
        <Input placeholder="Haydovchi, telefon yoki mashina qidirish..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} leftIcon={<Search size={16} />} />
        <select value={approval} onChange={(e) => { setApproval(e.target.value); setPage(1); }} className="input-base">
          <option value="">Barcha holatlar</option><option value="approved">Tasdiqlangan</option><option value="pending">Kutilmoqda</option>
        </select>
      </div>

      <AdminDataTable columns={['Haydovchi', 'Telefon', 'Mashina', 'Raqami', "O'rindiq", 'Holat', 'Amallar']} emptyMessage="Haydovchi topilmadi." isEmpty={driverList.length === 0} isLoading={isLoading} errorMessage={isError ? getErrorMessage(error, 'Haydovchilar yuklanmadi') : undefined}>
        {driverList.map((d: any) => (
          <tr key={d._id} className="hover:bg-[var(--surface-2)]/30 transition-colors">
            <td className="p-4 font-semibold">{d.user?.firstName ? `${d.user.firstName} ${d.user.lastName || ''}` : 'Ism kiritilmagan'}</td>
            <td className="p-4 font-mono whitespace-nowrap">{d.user?.phoneNumber || '-'}</td>
            <td className="p-4 font-mono">{d.carBrand} ({d.carColor})</td>
            <td className="p-4 font-mono font-bold whitespace-nowrap">{d.carNumber}</td>
            <td className="p-4">{d.totalSeats || 4}</td>
            <td className="p-4"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${d.isApproved ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>{d.isApproved ? t('admin.drivers.approved') : t('admin.drivers.pending')}</span></td>
            <td className="p-4"><div className="flex justify-end gap-2"><Button type="button" size="sm" variant="primary" disabled={d.isApproved} loading={actionDriverId === d._id && approveMutation.isPending} onClick={() => approveMutation.mutate(d._id)} leftIcon={<Check size={14} />} className="px-3 py-1.5 text-xs rounded-lg">Tasdiq</Button><Button type="button" size="sm" variant="danger" loading={actionDriverId === d._id && rejectMutation.isPending} onClick={() => rejectMutation.mutate(d._id)} leftIcon={<X size={14} />} className="px-3 py-1.5 text-xs rounded-lg">Rad</Button></div></td>
          </tr>
        ))}
      </AdminDataTable>

      <AdminPagination page={currentPage} totalPages={pagination.totalPages} onPageChange={setPage} />
    </AdminPage>
  );
};

export default AdminDrivers;

