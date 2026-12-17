import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Users, Car, Map, CheckCircle2, Clock, Radio } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar } from 'recharts';
import { adminApi } from '../../api/adminApi';
import SkeletonCard from '../../components/common/SkeletonCard';
import AdminPage from '../../components/admin/AdminPage';
import AdminStatCard from '../../components/admin/AdminStatCard';
import SosInbox from '../../components/admin/SosInbox';
import PilotMetrics from '../../components/admin/PilotMetrics';

const AdminDashboard: React.FC = () => {
  const { t } = useTranslation();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['adminDashboardStats'],
    queryFn: adminApi.getDashboardStats,
    refetchInterval: 30000,
  });

  const { data: onlineUsers } = useQuery({
    queryKey: ['adminOnlineUsers'],
    queryFn: adminApi.getOnlineUsers,
    refetchInterval: 10000,
  });

  const rideStatusData = useMemo(() => {
    const byStatus = stats?.raw?.rides?.byStatus || {};
    return [
      { name: 'Pending', rides: byStatus.pending || 0 },
      { name: 'Offered', rides: byStatus.offered || 0 },
      { name: 'Accepted', rides: byStatus.accepted || 0 },
      { name: 'In progress', rides: byStatus.in_progress || 0 },
      { name: 'Completed', rides: byStatus.completed || 0 },
      { name: 'Cancelled', rides: byStatus.cancelled || 0 },
    ];
  }, [stats]);

  const activityData = useMemo(() => ([
    { name: 'Bugun user', value: stats?.raw?.users?.today || 0 },
    { name: 'Bugun safar', value: stats?.raw?.rides?.today || 0 },
    { name: 'Online driver', value: stats?.raw?.drivers?.online || 0 },
    { name: 'Pending driver', value: stats?.raw?.drivers?.pending || 0 },
  ]), [stats]);

  if (isLoading) {
    return (
      <AdminPage
        title={t('admin.dashboard.title')}
        subtitle="Platforma holati, online faollik va asosiy operatsion ko'rsatkichlar."
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-2xl border border-[var(--border)] shimmer" />
          ))}
        </div>
        <SkeletonCard variant="history" count={2} />
      </AdminPage>
    );
  }

  return (
    <AdminPage
      title={t('admin.dashboard.title')}
      subtitle="Platforma holati, online faollik va asosiy operatsion ko'rsatkichlar."
      meta={<span>Avto yangilanish: dashboard 30s, online 10s</span>}
      actions={(
        <div className="flex items-center gap-2 bg-[var(--surface-1)] border border-[var(--border)] px-4 py-2 rounded-xl text-xs font-bold glass">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>Online foydalanuvchilar: {onlineUsers?.length || 0} ta</span>
        </div>
      )}
    >
      <SosInbox />
      <PilotMetrics />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        <div className="xl:col-span-1 sm:col-span-1">
          <AdminStatCard title={t('admin.dashboard.totalUsers')} value={stats?.totalUsers || 0} icon={Users} tone="sky" hint={`Bugun +${stats?.raw?.users?.today || 0}`} />
        </div>
        <div className="xl:col-span-1 sm:col-span-1">
          <AdminStatCard title={t('admin.dashboard.totalDrivers')} value={stats?.totalDrivers || 0} icon={Car} tone="amber" hint={`${stats?.raw?.drivers?.approved || 0} tasdiqlangan`} />
        </div>
        <div className="xl:col-span-1 sm:col-span-1">
          <AdminStatCard title={t('admin.dashboard.activeRides')} value={stats?.activeRides || 0} icon={Map} tone="emerald" hint={`Bugun +${stats?.raw?.rides?.today || 0}`} />
        </div>
        <div className="xl:col-span-1 sm:col-span-1">
          <AdminStatCard title="Tugallangan" value={stats?.completedRides || 0} icon={CheckCircle2} tone="violet" />
        </div>
        <div className="xl:col-span-1 sm:col-span-1">
          <AdminStatCard title="Kutilayotgan driver" value={stats?.raw?.drivers?.pending || 0} icon={Clock} tone="rose" />
        </div>
        <div className="xl:col-span-1 sm:col-span-1">
          <AdminStatCard title="Online driver" value={stats?.raw?.drivers?.online || 0} icon={Radio} tone="emerald" />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
          <h4 className="font-bold text-sm mb-4">Safarlar status bo'yicha</h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rideStatusData}>
                <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} />
                <YAxis stroke="var(--text-secondary)" fontSize={11} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="rides" fill="var(--accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-sm glass">
          <h4 className="font-bold text-sm mb-4">Operatsion faollik</h4>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData}>
                <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} />
                <YAxis stroke="var(--text-secondary)" fontSize={11} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="value" stroke="var(--success)" fill="rgba(0, 194, 168, 0.12)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </AdminPage>
  );
};

export default AdminDashboard;
