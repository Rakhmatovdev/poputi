import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Check, FileImage, Search, X } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useToast } from '../../components/common/useToast';
import AdminPage from '../../components/admin/AdminPage';
import AdminDataTable from '../../components/admin/AdminDataTable';
import AdminPagination from '../../components/admin/AdminPagination';

const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

function resolveUploadUrl(filePath?: string | null) {
  if (!filePath) return null;
  if (filePath.startsWith('http')) return filePath;
  const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
  return `${base}${filePath.startsWith('/') ? '' : '/'}${filePath}`;
}

const AdminDrivers: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [approval, setApproval] = useState('');
  const [page, setPage] = useState(1);
  const [actionDriverId, setActionDriverId] = useState<string | null>(null);
  const [previewDriver, setPreviewDriver] = useState<any | null>(null);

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

      <AdminDataTable columns={['Haydovchi', 'Telefon', 'Mashina', 'Raqami', "O'rindiq", 'Hujjatlar', 'Holat', 'Amallar']} emptyMessage="Haydovchi topilmadi." isEmpty={driverList.length === 0} isLoading={isLoading} errorMessage={isError ? getErrorMessage(error, 'Haydovchilar yuklanmadi') : undefined}>
        {driverList.map((d: any) => (
          <tr key={d._id} className="hover:bg-[var(--surface-2)]/30 transition-colors">
            <td className="p-4 font-semibold">{d.user?.firstName ? `${d.user.firstName} ${d.user.lastName || ''}` : 'Ism kiritilmagan'}</td>
            <td className="p-4 font-mono whitespace-nowrap">{d.user?.phoneNumber || '-'}</td>
            <td className="p-4 font-mono">{d.carBrand} ({d.carColor})</td>
            <td className="p-4 font-mono font-bold whitespace-nowrap">{d.carNumber}</td>
            <td className="p-4">{d.totalSeats || 4}</td>
            <td className="p-4">
              <div className="flex flex-col items-start gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  leftIcon={<FileImage size={14} />}
                  onClick={() => setPreviewDriver(d)}
                  className="px-2.5 py-1 text-xs rounded-lg"
                >
                  {d.licenseImage || d.carImage ? "Ko'rish" : "Yo'q"}
                </Button>
                {(() => {
                  const dates = [d.licenseExpiry, d.insuranceExpiry, d.inspectionExpiry].filter(Boolean);
                  if (!dates.length) return null;
                  const minDays = Math.min(
                    ...dates.map((v: string) =>
                      Math.ceil((new Date(v).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
                    )
                  );
                  if (minDays < 0) {
                    return <span className="text-[10px] font-bold text-rose-500">Muddati o&apos;tgan</span>;
                  }
                  if (minDays <= 30) {
                    return <span className="text-[10px] font-bold text-amber-500">{minDays} kun qoldi</span>;
                  }
                  return null;
                })()}
              </div>
            </td>
            <td className="p-4"><span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${d.isApproved ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>{d.isApproved ? t('admin.drivers.approved') : t('admin.drivers.pending')}</span></td>
            <td className="p-4"><div className="flex justify-end gap-2"><Button type="button" size="sm" variant="primary" disabled={d.isApproved} loading={actionDriverId === d._id && approveMutation.isPending} onClick={() => approveMutation.mutate(d._id)} leftIcon={<Check size={14} />} className="px-3 py-1.5 text-xs rounded-lg">Tasdiq</Button><Button type="button" size="sm" variant="danger" loading={actionDriverId === d._id && rejectMutation.isPending} onClick={() => rejectMutation.mutate(d._id)} leftIcon={<X size={14} />} className="px-3 py-1.5 text-xs rounded-lg">Rad</Button></div></td>
          </tr>
        ))}
      </AdminDataTable>

      <AdminPagination page={currentPage} totalPages={pagination.totalPages} onPageChange={setPage} />

      {previewDriver && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setPreviewDriver(null); }}
        >
          <div className="w-full max-w-lg rounded-3xl border border-[var(--border)] bg-[var(--surface-1)] p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h3 className="font-bold text-base">
                  {previewDriver.user?.firstName
                    ? `${previewDriver.user.firstName} ${previewDriver.user.lastName || ''}`.trim()
                    : 'Haydovchi hujjatlari'}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] font-mono">
                  {previewDriver.carBrand} · {previewDriver.carNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDriver(null)}
                className="p-2 rounded-xl hover:bg-[var(--surface-2)] text-[var(--text-secondary)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[var(--text-secondary)]">Prava (Guvohnoma)</p>
                {resolveUploadUrl(previewDriver.licenseImage) ? (
                  <img
                    src={resolveUploadUrl(previewDriver.licenseImage)!}
                    alt="Prava rasmi"
                    className="w-full h-44 object-cover rounded-2xl border border-[var(--border)]"
                  />
                ) : (
                  <div className="h-44 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Prava yuklanmagan
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[var(--text-secondary)]">Mashina rasmi</p>
                {resolveUploadUrl(previewDriver.carImage) ? (
                  <img
                    src={resolveUploadUrl(previewDriver.carImage)!}
                    alt="Mashina rasmi"
                    className="w-full h-44 object-cover rounded-2xl border border-[var(--border)]"
                  />
                ) : (
                  <div className="h-44 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-center text-xs text-[var(--text-secondary)]">
                    Mashina rasmi yuklanmagan
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {[
                { label: 'Guvohnoma muddati', val: previewDriver.licenseExpiry },
                { label: "Sug'urta muddati", val: previewDriver.insuranceExpiry },
                { label: "Texnik ko'rik", val: previewDriver.inspectionExpiry },
              ].map((doc) => {
                const daysLeft = doc.val
                  ? Math.ceil((new Date(doc.val).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
                  : null;
                const expired = daysLeft !== null && daysLeft < 0;
                const soon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 30;
                return (
                  <div
                    key={doc.label}
                    className={`p-2.5 rounded-xl border ${
                      expired
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                        : soon
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                          : 'bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <p className="text-[10px] font-bold">{doc.label}</p>
                    <p className="font-mono font-semibold mt-0.5">
                      {doc.val ? new Date(doc.val).toLocaleDateString('uz-UZ') : 'Kiritilmagan'}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <Button
                type="button"
                size="sm"
                variant="danger"
                loading={actionDriverId === previewDriver._id && rejectMutation.isPending}
                onClick={() => {
                  rejectMutation.mutate(previewDriver._id);
                  setPreviewDriver(null);
                }}
                leftIcon={<X size={14} />}
              >
                Rad etish
              </Button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                disabled={previewDriver.isApproved}
                loading={actionDriverId === previewDriver._id && approveMutation.isPending}
                onClick={() => {
                  approveMutation.mutate(previewDriver._id);
                  setPreviewDriver(null);
                }}
                leftIcon={<Check size={14} />}
              >
                Tasdiqlash
              </Button>
            </div>
          </div>
        </div>
      )}
    </AdminPage>
  );
};

export default AdminDrivers;

