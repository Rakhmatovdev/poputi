import React from 'react';

interface AdminPageProps {
  title: string;
  subtitle?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const AdminPage: React.FC<AdminPageProps> = ({ title, subtitle, meta, actions, children }) => (
  <div className="space-y-6">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0">
        <h2 className="font-display font-bold text-2xl text-[var(--text-primary)]">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-[var(--text-secondary)]">{subtitle}</p>}
        {meta && <div className="mt-2 text-xs text-[var(--text-secondary)]">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
    {children}
  </div>
);

export default AdminPage;