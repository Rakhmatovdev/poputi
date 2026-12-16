import { useEffect } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { notificationApi, notificationKeys } from '../../api/notificationApi';
import { registerAndroidPushToken } from '../../api/pushDeviceApi';
import { useAuthStore } from '../../store/authStore';
import { getRideNotificationPath } from '../../utils/rideNotificationPath';

export default function AndroidPush() {
  const userId = useAuthStore((state) => state.user?._id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId || Capacitor.getPlatform() !== 'android' || import.meta.env.VITE_ANDROID_PUSH !== 'true') return;

    const listeners: PluginListenerHandle[] = [];
    let disposed = false;
    const add = async (handle: Promise<PluginListenerHandle>) => {
      const listener = await handle;
      if (disposed) await listener.remove();
      else listeners.push(listener);
    };
    const refreshNotifications = () => {
      if (!disposed && useAuthStore.getState().user?._id === userId) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.account(userId) });
      }
    };

    async function register() {
      await add(PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
        const { rideId, type, notificationId, recipient } = notification.data ?? {};
        const user = useAuthStore.getState().user;
        if (disposed || !user || user._id !== userId || (recipient && recipient !== userId)) return;
        const path = getRideNotificationPath(rideId, type, user.role);
        if (path) navigate(path);
        if (typeof notificationId === 'string' && /^[a-f0-9]{24}$/i.test(notificationId)) {
          void notificationApi.markRead(notificationId).then(refreshNotifications, refreshNotifications);
        } else {
          refreshNotifications();
        }
      }));
      await add(PushNotifications.addListener('pushNotificationReceived', (notification) => {
        const recipient = notification.data?.recipient;
        if (!recipient || recipient === userId) refreshNotifications();
      }));
      await add(PushNotifications.addListener('registration', ({ value }) => {
        if (disposed || useAuthStore.getState().user?._id !== userId) return;
        void registerAndroidPushToken(value).catch(() => {});
      }));
      if (disposed) return;
      let { receive } = await PushNotifications.checkPermissions();
      if (receive === 'prompt' || receive === 'prompt-with-rationale') {
        ({ receive } = await PushNotifications.requestPermissions());
      }
      if (!disposed && receive === 'granted') await PushNotifications.register();
    }

    void register().catch(() => {});
    return () => {
      disposed = true;
      listeners.forEach((listener) => { void listener.remove(); });
    };
  }, [navigate, queryClient, userId]);

  return null;
}
