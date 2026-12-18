/* oxlint-disable react/only-export-components */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { rideKeys } from '../api/rideQueries';
import { notificationKeys } from '../api/notificationApi';
import { useToast } from '../components/common/useToast';

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  isConnected: false,
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?._id);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setSocket((current) => {
        current?.disconnect();
        return null;
      });
      setIsConnected(false);
      return;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const nextSocket = io(socketUrl, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 2000,
    });

    setSocket(nextSocket);

    const refreshNotifications = () => {
      if (!userId || useAuthStore.getState().user?._id !== userId) return;
      const queryKey = notificationKeys.account(userId);
      void queryClient.cancelQueries({ queryKey }).then(() => queryClient.invalidateQueries({ queryKey }));
    };

    let connectedOnce = false;
    nextSocket.on('connect', () => {
      setIsConnected(true);
      refreshNotifications();
      if (connectedOnce) {
        for (const queryKey of [rideKeys.active, ['rideDetails'], ['rideOffers'], rideKeys.history]) {
          void queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
        }
      }
      connectedOnce = true;
      if (import.meta.env.DEV) console.log('[Socket] Connected:', nextSocket.id);
    });

    nextSocket.on('disconnect', () => {
      setIsConnected(false);
      if (import.meta.env.DEV) console.log('[Socket] Disconnected');
    });

    nextSocket.on('connect_error', (err) => {
      if (import.meta.env.DEV) console.error('[Socket] Connection error:', err.message);
    });

    const refreshRide = ({ rideId }: { rideId: string }) => {
      void queryClient.invalidateQueries({ queryKey: rideKeys.detail(rideId) });
      void queryClient.invalidateQueries({ queryKey: rideKeys.active });
    };
    const refreshOffers = (event: { rideId: string }) => {
      refreshRide(event);
      void queryClient.invalidateQueries({ queryKey: rideKeys.offers(event.rideId) });
    };

    nextSocket.on('offer:new', refreshOffers);
    nextSocket.on('offer:cancelled', refreshOffers);
    nextSocket.on('offer:countered', (event: { rideId: string }) => {
      refreshOffers(event);
      void queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] });
      showToast("Yo'lovchidan yangi qarshi narx taklifi keldi!", 'info');
    });
    nextSocket.on('offer:counter_responded', (event: { rideId: string; action?: string }) => {
      refreshOffers(event);
      showToast(
        event.action === 'accept'
          ? 'Haydovchi qarshi narxingizga rozi bo‘ldi!'
          : 'Haydovchi qarshi narxingizni rad etdi',
        event.action === 'accept' ? 'success' : 'info'
      );
    });
    nextSocket.on('ride:arrived', (event: { rideId: string }) => {
      refreshRide(event);
      void queryClient.invalidateQueries({ queryKey: ['myAcceptedOffers'] });
      showToast('Haydovchi yetib keldi! 5 daqiqa bepul kutish boshlandi.', 'success');
    });
    nextSocket.on('ride:status_updated', refreshRide);
    nextSocket.on('ride:closed', refreshOffers);
    nextSocket.on('ride:completed', (event: { rideId: string }) => {
      refreshRide(event);
      void queryClient.invalidateQueries({ queryKey: rideKeys.history });
    });
    nextSocket.on('notification:new', refreshNotifications);
    nextSocket.on('notification:updated', refreshNotifications);
    nextSocket.on('ride:payment_updated', ({ rideId }) => {
      void queryClient.invalidateQueries({ queryKey: rideKeys.detail(rideId) });
      void queryClient.invalidateQueries({ queryKey: rideKeys.history });
    });
    nextSocket.on('ride:sos_updated', ({ rideId }: { rideId: string }) => {
      void queryClient.invalidateQueries({ queryKey: ['rideSos', rideId] });
    });

    // Keep the backend's Redis-based online presence key alive (expires after 35s of silence)
    const pingInterval = setInterval(() => {
      if (nextSocket.connected) nextSocket.emit('ping');
    }, 25000);

    return () => {
      clearInterval(pingInterval);
      nextSocket.removeAllListeners();
      nextSocket.disconnect();
      setSocket((current) => (current === nextSocket ? null : current));
      setIsConnected(false);
    };
  }, [accessToken, isAuthenticated, queryClient, userId, showToast]);

  const value = useMemo(() => ({ socket, isConnected }), [socket, isConnected]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  return useContext(SocketContext);
}
