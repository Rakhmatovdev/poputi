import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clsx } from 'clsx';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showCloseButton?: boolean;
  closeOnBackdrop?: boolean;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
};

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  showCloseButton = true,
  closeOnBackdrop = true,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 cursor-default bg-black/70"
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-label="Modalni yopish"
      />
      <section
        role="dialog"
        aria-modal="true"
        className={clsx(
          'relative z-10 w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-1)] shadow-2xl shadow-black/30',
          sizeClasses[size]
        )}
      >
        {(title || showCloseButton) && (
          <header className="flex min-h-14 items-center justify-between border-b border-[var(--border)] px-5">
            {title && <h2 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h2>}
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                className="ml-auto grid h-8 w-8 place-items-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                aria-label="Yopish"
              >
                <X size={17} />
              </button>
            )}
          </header>
        )}
        <div className="p-5">{children}</div>
      </section>
    </div>,
    document.body
  );
};

export default Modal;