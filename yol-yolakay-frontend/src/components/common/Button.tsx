import React from 'react';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<Variant, string> = {
  primary: 'bg-[#ff6b1a] text-[#20150f] border border-[#ff6b1a] hover:bg-[#ff7a2f] hover:border-[#ff7a2f] active:bg-[#e95a0c] shadow-[0_6px_18px_rgba(255,107,26,0.18)]',
  secondary: 'bg-[var(--surface-1)] text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--surface-2)]',
  danger: 'bg-rose-600 text-white border border-rose-600 hover:bg-rose-500',
  ghost: 'bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]',
  outline: 'bg-transparent border border-[#ff6b1a] text-[#ff6b1a] hover:bg-[#ff6b1a]/10',
};

const sizeStyles: Record<Size, string> = {
  sm: 'min-h-9 px-3 py-2 text-xs gap-1.5 rounded-md',
  md: 'min-h-11 px-4 py-2.5 text-sm gap-2 rounded-xl',
  lg: 'min-h-12 px-5 py-3 text-base gap-2 rounded-lg',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  children,
  className,
  disabled,
  ...props
}) => (
  <button
    className={clsx(
      'inline-flex items-center justify-center font-semibold transition-colors duration-150',
      'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ff6b1a]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-primary)]',
      'disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
      variantStyles[variant],
      sizeStyles[size],
      fullWidth && 'w-full',
      className
    )}
    disabled={disabled || loading}
    {...props}
  >
    {loading ? <Loader2 className="animate-spin" size={size === 'sm' ? 14 : 17} /> : leftIcon}
    {children && <span>{children}</span>}
    {!loading && rightIcon}
  </button>
);

export default Button;