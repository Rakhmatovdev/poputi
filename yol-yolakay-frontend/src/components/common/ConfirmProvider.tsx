import React, { useCallback, useMemo, useState } from 'react';
import Button from './Button';
import Modal from './Modal';
import { ConfirmContext } from './useConfirm';
import type { ConfirmOptions } from './useConfirm';

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

export const ConfirmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...options, resolve });
    });
  }, []);

  const close = useCallback((confirmed: boolean) => {
    setPending((current) => {
      current?.resolve(confirmed);
      return null;
    });
  }, []);

  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Modal
        isOpen={Boolean(pending)}
        onClose={() => close(false)}
        title={pending?.title}
        size="sm"
        closeOnBackdrop={false}
      >
        <div className="space-y-5">
          <p className="text-sm leading-6 text-[var(--text-secondary)]">{pending?.message}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={() => close(false)}>
              {pending?.cancelLabel || 'Bekor qilish'}
            </Button>
            <Button type="button" variant={pending?.variant || 'primary'} size="sm" onClick={() => close(true)}>
              {pending?.confirmLabel || 'Tasdiqlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
};

export default ConfirmProvider;

