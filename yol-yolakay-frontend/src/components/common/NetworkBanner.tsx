import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, Wifi } from 'lucide-react';

export const NetworkBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showRestored, setShowRestored] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowRestored(true);
      const timer = setTimeout(() => setShowRestored(false), 3000);
      return () => clearTimeout(timer);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowRestored(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline && !showRestored) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -50, opacity: 0 }}
        className={`fixed top-0 inset-x-0 z-50 py-1.5 px-4 text-center text-xs font-bold flex items-center justify-center gap-2 shadow-md ${
          !isOnline
            ? 'bg-rose-600 text-white'
            : 'bg-emerald-600 text-white'
        }`}
      >
        {!isOnline ? (
          <>
            <WifiOff size={14} className="animate-pulse" />
            <span>Internet aloqasi uzildi — saqlangan ma'lumotlar ko'rsatilmoqda...</span>
          </>
        ) : (
          <>
            <Wifi size={14} />
            <span>Internet aloqasi tiklandi!</span>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
};

export default NetworkBanner;
