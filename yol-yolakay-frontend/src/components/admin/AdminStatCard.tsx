import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface AdminStatCardProps {
  title: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: 'amber' | 'emerald' | 'sky' | 'rose' | 'violet';
  hint?: string;
}

const toneMap = {
  amber: 'text-[#ff6b1a] border-[#ff6b1a]/20 bg-[#ff6b1a]/8',
  emerald: 'text-emerald-500 border-emerald-500/20 bg-emerald-500/8',
  sky: 'text-sky-500 border-sky-500/20 bg-sky-500/8',
  rose: 'text-rose-500 border-rose-500/20 bg-rose-500/8',
  violet: 'text-indigo-500 border-indigo-500/20 bg-indigo-500/8',
};

const AdminStatCard: React.FC<AdminStatCardProps> = ({ title, value, icon: Icon, tone = 'amber', hint }) => (
  <div className="flex min-h-32 flex-col justify-between border border-[var(--border)] bg-[var(--surface-1)] p-4">
    <div className="flex items-start justify-between gap-3">
      <p className="text-xs font-medium text-[var(--text-secondary)]">{title}</p>
      <span className={'grid h-8 w-8 place-items-center rounded-md border ' + toneMap[tone]}>
        <Icon size={16} />
      </span>
    </div>
    <div className="mt-5">
      <strong className="text-2xl font-bold tabular-nums text-[var(--text-primary)]">{value}</strong>
      {hint && <p className="mt-1 text-[10px] text-[var(--text-secondary)]">{hint}</p>}
    </div>
  </div>
);

export default AdminStatCard;