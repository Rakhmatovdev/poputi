import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, ShieldCheck } from 'lucide-react';
import { adminApi } from '../../api/adminApi';
import Input from '../../components/common/Input';
import AdminPage from '../../components/admin/AdminPage';
import AdminDataTable from '../../components/admin/AdminDataTable';
import AdminPagination from '../../components/admin/AdminPagination';

const getErrorMessage = (err: unknown, fallback: string) => (err as any)?.response?.data?.message || fallback;

const AdminAuditLogs: React.FC = () => {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const params = { page, limit: 20, action: action || undefined, entityType: entityType || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined };
  const { data, isLoading, isError, error } = useQuery({ queryKey: ['adminAuditLogs', params], queryFn: () => adminApi.getAuditLogs(params) });

  const logs = (data as any)?.data || [];
  const pagination = (data as any)?.pagination || { page: 1, totalPages: 1, total: logs.length };
  const currentPage = pagination.page || page;

  return (
    <AdminPage
      title="Audit log"
      subtitle="Admin va moderatorlar bajargan muhim amallar tarixi."
      meta={<>Jami: <span className="font-bold text-[var(--text-primary)]">{pagination.total ?? logs.length}</span></>}
      actions={<ShieldCheck size={22} className="text-[var(--accent)]" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-[220px_220px_1fr_1fr] gap-3">
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="input-base">
          <option value="">Barcha actionlar</option>
          <option value="user.block">user.block</option>
          <option value="user.unblock">user.unblock</option>
          <option value="user.delete">user.delete</option>
          <option value="user.admin_update">user.admin_update</option>
          <option value="driver.approve">driver.approve</option>
          <option value="driver.reject">driver.reject</option>
          <option value="role.create">role.create</option>
          <option value="role.update">role.update</option>
          <option value="role.delete">role.delete</option>
          <option value="notification.bulk_send">notification.bulk_send</option>
          <option value="ride.status_update">ride.status_update</option>
        </select>
        <select value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} className="input-base">
          <option value="">Barcha entitylar</option>
          <option value="user">user</option>
          <option value="driverProfile">driverProfile</option>
          <option value="role">role</option>
          <option value="notification">notification</option>
          <option value="ride">ride</option>
        </select>
        <Input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} leftIcon={<Calendar size={15} />} />
        <Input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} leftIcon={<Calendar size={15} />} />
      </div>

      <AdminDataTable columns={['Vaqt', 'Admin', 'Action', 'Entity', 'Metadata']} emptyMessage="Audit yozuvi topilmadi." isEmpty={logs.length === 0} isLoading={isLoading} errorMessage={isError ? getErrorMessage(error, 'Audit log yuklanmadi') : undefined}>
        {logs.map((log: any) => {
          const actorName = [log.actor?.firstName, log.actor?.lastName].filter(Boolean).join(' ') || log.actor?.phoneNumber || 'Admin';
          return (
            <tr key={log._id} className="hover:bg-[var(--surface-2)]/30 transition-colors align-top">
              <td className="p-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
              <td className="p-4 font-semibold whitespace-nowrap">{actorName}<div className="text-[10px] text-[var(--text-secondary)] font-mono mt-1">{log.actor?.role}</div></td>
              <td className="p-4"><span className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold bg-[var(--surface-2)] text-[var(--accent)]">{log.action}</span></td>
              <td className="p-4 font-mono text-xs whitespace-nowrap">{log.entityType}<div className="text-[10px] text-[var(--text-secondary)] mt-1">{log.entityId || '-'}</div></td>
              <td className="p-4"><pre className="max-w-md whitespace-pre-wrap text-[10px] leading-relaxed text-[var(--text-secondary)]">{JSON.stringify(log.metadata || {}, null, 2)}</pre></td>
            </tr>
          );
        })}
      </AdminDataTable>

      <AdminPagination page={currentPage} totalPages={pagination.totalPages} onPageChange={setPage} />
    </AdminPage>
  );
};

export default AdminAuditLogs;
