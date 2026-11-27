import React from 'react';
import Button from '../common/Button';

interface AdminPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const AdminPagination: React.FC<AdminPaginationProps> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <div className="flex justify-center items-center gap-4">
      <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => onPageChange(Math.max(1, page - 1))}>
        Orqaga
      </Button>
      <span className="text-xs font-medium">{page} / {totalPages}</span>
      <Button size="sm" variant="secondary" disabled={page === totalPages} onClick={() => onPageChange(Math.min(totalPages, page + 1))}>
        Oldinga
      </Button>
    </div>
  );
};

export default AdminPagination;