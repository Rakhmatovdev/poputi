import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';

interface AdminDataTableProps {
  columns: string[];
  emptyMessage: string;
  children: React.ReactNode;
  colSpan?: number;
  isEmpty?: boolean;
  isLoading?: boolean;
  errorMessage?: string;
}

const AdminDataTable: React.FC<AdminDataTableProps> = ({
  columns,
  emptyMessage,
  children,
  colSpan,
  isEmpty,
  isLoading,
  errorMessage,
}) => (
  <div className="overflow-hidden border border-[var(--border)] bg-[var(--surface-1)]">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-[10px] font-semibold uppercase text-[var(--text-secondary)]">
            {columns.map((column) => (
              <th key={column} className={column === 'Amallar' ? 'px-4 py-3 text-right' : 'px-4 py-3'}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)] text-sm">
          {isLoading && (
            <tr><td className="p-10 text-center text-sm text-[var(--text-secondary)]" colSpan={colSpan || columns.length}>
              <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin text-[#ff6b1a]" /> Yuklanmoqda...</span>
            </td></tr>
          )}
          {!isLoading && errorMessage && (
            <tr><td className="p-10 text-center text-sm text-rose-500" colSpan={colSpan || columns.length}>
              <span className="inline-flex items-center gap-2"><AlertCircle size={16} />{errorMessage}</span>
            </td></tr>
          )}
          {!isLoading && !errorMessage && children}
          {!isLoading && !errorMessage && isEmpty && (
            <tr><td className="p-10 text-center text-sm text-[var(--text-secondary)]" colSpan={colSpan || columns.length}>{emptyMessage}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);

export default AdminDataTable;