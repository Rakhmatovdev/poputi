import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Ban, Bell, CheckCircle2, Save, Search, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import { useConfirm } from '../../components/common/useConfirm';
import { useToast } from '../../components/common/useToast';
import AdminPage from '../../components/admin/AdminPage';
import AdminDataTable from '../../components/admin/AdminDataTable';
import AdminPagination from '../../components/admin/AdminPagination';

const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

const AdminUsers: React.FC = () => {
  const { t: translate } = useTranslation();
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [actionUserId, setActionUserId] = useState<string | null>(null);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});

  const userParams = { search: search || undefined, role: role || undefined, isActive: status === '' ? undefined : status === 'active', page, limit: 20 };
  const { data: usersData, isLoading, isError, error } = useQuery({ queryKey: ['adminUsers', userParams], queryFn: () => adminApi.getUsers(userParams) });
  const { data: roles = [] } = useQuery({ queryKey: ['adminRoles'], queryFn: adminApi.getRoles });

  const updateUserMutation = useMutation({
    mutationFn: ({ id, nextRole }: { id: string; nextRole: string }) => adminApi.updateUserAdmin(id, { role: nextRole }),
    onMutate: ({ id }) => setActionUserId(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      showToast('Foydalanuvchi roli yangilandi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Foydalanuvchi yangilanmadi'), 'error'),
    onSettled: () => setActionUserId(null),
  });

  const blockMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => isActive ? adminApi.blockUser(id) : adminApi.unblockUser(id),
    onMutate: ({ id }) => setActionUserId(id),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      showToast(variables.isActive ? 'Foydalanuvchi bloklandi' : 'Foydalanuvchi blokdan chiqarildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Amal bajarilmadi'), 'error'),
    onSettled: () => setActionUserId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteUser,
    onMutate: (id) => setActionUserId(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      showToast('Foydalanuvchi o\'chirildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Foydalanuvchini o\'chirish bajarilmadi'), 'error'),
    onSettled: () => setActionUserId(null),
  });

  const notifyMutation = useMutation({
    mutationFn: adminApi.sendBulkNotification,
    onSuccess: () => {
      setNoticeTitle('');
      setNoticeBody('');
      showToast('Xabar yuborildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Xabar yuborilmadi'), 'error'),
  });

  const users = (usersData as any)?.data || [];
  const pagination = (usersData as any)?.pagination || { totalPages: 1, page: 1, total: users.length };
  const currentPage = pagination.page || page;
  const roleOptions = roles.length ? roles.map((r: any) => r.name) : ['user', 'driver', 'admin', 'moderator'];

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({
      title: 'Foydalanuvchini o\'chirish',
      message: 'Bu amal foydalanuvchini tizimdan olib tashlaydi. Davom etasizmi?',
      confirmLabel: 'O\'chirish',
      variant: 'danger',
    });
    if (confirmed) deleteMutation.mutate(id);
  };

  const handleNotifyAll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) {
      showToast('Xabar sarlavhasi va matnini kiriting', 'error');
      return;
    }
    notifyMutation.mutate({ title: noticeTitle.trim(), body: noticeBody.trim(), type: 'system', sendToAll: true });
  };

  return (
    <AdminPage title={translate('admin.users.title')} subtitle="Foydalanuvchilarni qidirish, role berish, bloklash va ommaviy xabar yuborish." meta={<>Jami: <span className="font-bold text-[var(--text-primary)]">{pagination.total ?? users.length}</span></>}>
      <form onSubmit={handleNotifyAll} className="p-4 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl glass grid grid-cols-1 lg:grid-cols-[1fr_2fr_auto] gap-3 items-end">
        <Input label="Ommaviy xabar sarlavhasi" placeholder="Masalan: Texnik ishlar" value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} />
        <Input label="Xabar matni" placeholder="Barcha faol foydalanuvchilarga yuboriladi" value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} />
        <Button type="submit" size="sm" variant="primary" loading={notifyMutation.isPending} leftIcon={<Bell size={15} />} className="h-10">Yuborish</Button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_160px_160px] gap-3">
        <Input placeholder="Ism yoki telefon qidirish..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} leftIcon={<Search size={16} />} />
        <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="input-base"><option value="">Barcha rollar</option>{roleOptions.map((item: string) => <option key={item} value={item}>{item}</option>)}</select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-base"><option value="">Barcha holatlar</option><option value="active">Faol</option><option value="blocked">Bloklangan</option></select>
      </div>

      <AdminDataTable columns={['Foydalanuvchi', 'Telefon', 'Rol', 'Holat', 'Amallar']} emptyMessage="Foydalanuvchi topilmadi." isEmpty={users.length === 0} isLoading={isLoading} errorMessage={isError ? getErrorMessage(error, 'Foydalanuvchilar yuklanmadi') : undefined}>
        {users.map((u: any) => {
          const nextRole = roleDrafts[u._id] || u.role;
          return (
            <tr key={u._id} className="hover:bg-[var(--surface-2)]/30 transition-colors">
              <td className="p-4 font-semibold">{u.firstName ? `${u.firstName} ${u.lastName || ''}` : "Tizimda yo'q"}</td>
              <td className="p-4 font-mono whitespace-nowrap">{u.phoneNumber}</td>
              <td className="p-4"><div className="flex items-center gap-2 min-w-[210px]"><select value={nextRole} onChange={(e) => setRoleDrafts({ ...roleDrafts, [u._id]: e.target.value })} className="input-base h-9 py-1 text-xs" disabled={actionUserId === u._id}>{roleOptions.map((item: string) => <option key={item} value={item}>{item}</option>)}</select><button type="button" title="Rolni saqlash" onClick={() => updateUserMutation.mutate({ id: u._id, nextRole })} disabled={nextRole === u.role || actionUserId === u._id} className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--accent)] hover:bg-[var(--accent)]/10 disabled:opacity-50"><Save size={16} /></button></div></td>
              <td className="p-4"><span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold ${u.isActive ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>{u.isActive ? <CheckCircle2 size={12} /> : <Ban size={12} />}{u.isActive ? 'Faol' : 'Bloklangan'}</span></td>
              <td className="p-4"><div className="flex justify-end gap-2"><button type="button" title={u.isActive ? 'Bloklash' : 'Blokdan chiqarish'} onClick={() => blockMutation.mutate({ id: u._id, isActive: u.isActive })} disabled={actionUserId === u._id} className={`p-1.5 rounded-lg border border-[var(--border)] transition-colors ${u.isActive ? 'text-rose-500 hover:bg-rose-500/10' : 'text-emerald-500 hover:bg-emerald-500/10'}`}><Ban size={16} /></button><button type="button" title="O'chirish" onClick={() => handleDelete(u._id)} disabled={actionUserId === u._id} className="p-1.5 rounded-lg border border-[var(--border)] text-rose-500 hover:bg-rose-500/10 transition-colors"><Trash2 size={16} /></button></div></td>
            </tr>
          );
        })}
      </AdminDataTable>

      <AdminPagination page={currentPage} totalPages={pagination.totalPages} onPageChange={setPage} />
    </AdminPage>
  );
};

export default AdminUsers;

