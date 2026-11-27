import React from 'react';
import { Loader2, Route } from 'lucide-react';

export const Loader: React.FC<{ message?: string }> = ({ message }) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-[var(--bg-primary)]">
    <div className="flex flex-col items-center">
      <div className="relative grid h-14 w-14 place-items-center rounded-lg border border-[#ff6b1a]/30 bg-[var(--surface-1)] text-[#ff6b1a]">
        <Route size={24} />
        <Loader2 className="absolute -inset-2 h-[70px] w-[70px] animate-spin text-[#ff6b1a]/70" strokeWidth={1} />
      </div>
      <strong className="mt-5 text-sm text-[var(--text-primary)]">Yo'l-Yo'lakay</strong>
      {message && <p className="mt-2 text-xs text-[var(--text-secondary)]">{message}</p>}
    </div>
  </div>
);

export const InlineLoader: React.FC<{ className?: string }> = ({ className }) => (
  <div className={'flex items-center justify-center p-8 ' + (className || '')}>
    <Loader2 className="h-6 w-6 animate-spin text-[#ff6b1a]" />
  </div>
);

export default Loader;