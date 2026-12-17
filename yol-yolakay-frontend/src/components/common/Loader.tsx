import React from 'react';
import { Loader2, Route } from 'lucide-react';

export const Loader: React.FC<{ message?: string }> = ({ message }) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-[var(--bg-primary)]/95 backdrop-blur-sm animate-fade-in">
    <div className="flex flex-col items-center">
      <div className="relative grid h-14 w-14 place-items-center rounded-2xl border border-[#ff6b1a]/30 bg-[var(--surface-1)] text-[#ff6b1a] shadow-[0_0_24px_rgba(255,107,26,0.16)]">
        <Route size={24} className="animate-pulse" />
        <Loader2 className="absolute -inset-2 h-[72px] w-[72px] animate-spin text-[#ff6b1a]/75" strokeWidth={1.25} />
      </div>
      <strong className="mt-5 text-sm font-semibold tracking-tight text-[var(--text-primary)]">Yo'l-Yo'lakay</strong>
      {message && <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{message}</p>}
    </div>
  </div>
);

export const InlineLoader: React.FC<{ className?: string; label?: string }> = ({ className, label }) => (
  <div className={'flex flex-col items-center justify-center gap-2.5 p-8 animate-fade-in ' + (className || '')}>
    <Loader2 className="h-6 w-6 animate-spin text-[#ff6b1a]" />
    {label && <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>}
  </div>
);

export default Loader;