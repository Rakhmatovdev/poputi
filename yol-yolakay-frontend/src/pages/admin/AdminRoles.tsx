import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Save, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import { useConfirm } from '../../components/common/useConfirm';
import { useToast } from '../../components/common/useToast';
import AdminPage from '../../components/admin/AdminPage';
import AdminDataTable from '../../components/admin/AdminDataTable';

const allPermissions = [
  '*',
  'users:view', 'users:edit', 'users:delete',
  'drivers:view', 'drivers:approve',
  'rides:view', 'rides:edit',
  'roles:view', 'roles:edit',
  'notifications:send',
];

const protectedRoles = ['user', 'driver', 'admin', 'moderator'];
const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

const AdminRoles: React.FC = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [roleName, setRoleName] = useState('');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [draftPermissions, setDraftPermissions] = useState<Record<string, string[]>>({});

  const { data: roles = [], isLoading, isError, error } = useQuery({
    queryKey: ['adminRoles'],
    queryFn: adminApi.getRoles,
  });

  const createRoleMutation = useMutation({
    mutationFn: adminApi.createRole,
    onSuccess: () => {
      setRoleName('');
      setPermissions([]);
      queryClient.invalidateQueries({ queryKey: ['adminRoles'] });
      showToast('Rol yaratildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Rol yaratilmadi'), 'error'),
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, nextPermissions }: { id: string; nextPermissions: string[] }) =>
      adminApi.updateRole(id, { permissions: nextPermissions }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminRoles'] });
      showToast('Rol huquqlari yangilandi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Rol yangilanmadi'), 'error'),
  });

  const deleteRoleMutation = useMutation({
    mutationFn: adminApi.deleteRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminRoles'] });
      showToast('Rol o\'chirildi', 'success');
    },
    onError: (err: unknown) => showToast(getErrorMessage(err, 'Rol o\'chirilmadi'), 'error'),
  });

  const toggleCreatePermission = (perm: string) => {
    setPermissions((current) => current.includes(perm) ? current.filter((p) => p !== perm) : [...current, perm]);
  };

  const toggleDraftPermission = (roleId: string, original: string[], perm: string) => {
    const current = draftPermissions[roleId] || original;
    setDraftPermissions({
      ...draftPermissions,
      [roleId]: current.includes(perm) ? current.filter((p) => p !== perm) : [...current, perm],
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) {
      showToast('Rol nomini kiriting', 'error');
      return;
    }
    createRoleMutation.mutate({ name: roleName.trim(), permissions });
  };

  const handleDelete = async (id: string, name: string) => {
    const confirmed = await confirm({
      title: 'Rolni o\'chirish',
      message: `${name} rolini o'chirishni tasdiqlaysizmi?`,
      confirmLabel: 'O\'chirish',
      variant: 'danger',
    });
    if (confirmed) deleteRoleMutation.mutate(id);
  };

  return (
    <AdminPage title={t('admin.roles.title')} subtitle="Admin va moderator rollariga aniq permission berish va nazorat qilish.">
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass xl:col-span-1">
          <h3 className="font-bold text-sm mb-4">Yangi rol yaratish</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Rol nomi"
              placeholder="Masalan: dispatcher"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              required
            />
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-2">
                Huquqlar
              </label>
              <div className="space-y-2 max-h-56 overflow-y-auto p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl">
                {allPermissions.map((perm) => (
                  <label key={perm} className="flex items-center gap-2 text-xs cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={permissions.includes(perm)}
                      onChange={() => toggleCreatePermission(perm)}
                    />
                    <span className="font-mono">{perm}</span>
                  </label>
                ))}
              </div>
            </div>
            <Button type="submit" variant="primary" size="sm" fullWidth loading={createRoleMutation.isPending}>
              Yaratish
            </Button>
          </form>
        </div>

        <div className="xl:col-span-2">
          <AdminDataTable columns={['Rol nomi', 'Huquqlar', 'Amallar']} emptyMessage="Rol topilmadi." isEmpty={roles.length === 0} isLoading={isLoading} errorMessage={isError ? getErrorMessage(error, 'Rollar yuklanmadi') : undefined}>
            {roles.map((r: any) => {
              const currentPermissions = draftPermissions[r._id] || r.permissions || [];
              const isProtected = protectedRoles.includes(r.name);

              return (
                <tr key={r._id} className="hover:bg-[var(--surface-2)]/30 transition-colors align-top">
                  <td className="p-4 font-semibold font-mono text-[var(--accent)] whitespace-nowrap">
                    {r.name}
                    {isProtected && <div className="text-[10px] text-[var(--text-secondary)] font-sans mt-1">default role</div>}
                  </td>
                  <td className="p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-[320px]">
                      {allPermissions.map((perm) => (
                        <label key={perm} className="flex items-center gap-2 text-xs cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={currentPermissions.includes(perm)}
                            onChange={() => toggleDraftPermission(r._id, r.permissions || [], perm)}
                          />
                          <span className="font-mono">{perm}</span>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        loading={updateRoleMutation.isPending}
                        onClick={() => updateRoleMutation.mutate({ id: r._id, nextPermissions: currentPermissions })}
                        leftIcon={<Save size={14} />}
                        className="px-3 py-1.5 text-xs rounded-lg"
                      >
                        Saqlash
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={isProtected}
                        loading={deleteRoleMutation.isPending}
                        onClick={() => handleDelete(r._id, r.name)}
                        leftIcon={<Trash2 size={14} />}
                        className="px-3 py-1.5 text-xs rounded-lg"
                      >
                        O'chirish
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </AdminDataTable>
        </div>
      </div>
    </AdminPage>
  );
};

export default AdminRoles;

