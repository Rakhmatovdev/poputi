import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

const FREE_WAIT_SECONDS = 5 * 60;

export const WaitingTimer: React.FC<{ arrivedAt?: string | null }> = ({ arrivedAt }) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!arrivedAt) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [arrivedAt]);

  if (!arrivedAt) return null;

  const arrivedMs = new Date(arrivedAt).getTime();
  if (Number.isNaN(arrivedMs)) return null;

  const elapsedSec = Math.max(0, Math.floor((now - arrivedMs) / 1000));
  const remainingFree = FREE_WAIT_SECONDS - elapsedSec;
  const isOvertime = remainingFree < 0;
  const displaySec = Math.abs(remainingFree);
  const mm = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const ss = String(displaySec % 60).padStart(2, '0');

  return (
    <div
      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold ${
        isOvertime
          ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
          : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
      }`}
    >
      <span className="flex items-center gap-1.5">
        <Clock size={14} className="animate-pulse" />
        {isOvertime ? 'Bepul kutish tugadi (pullik kutish):' : 'Haydovchi kutmoqda (bepul):'}
      </span>
      <span className="font-mono font-bold text-sm">
        {isOvertime ? `+${mm}:${ss}` : `${mm}:${ss}`}
      </span>
    </div>
  );
};

export default WaitingTimer;
