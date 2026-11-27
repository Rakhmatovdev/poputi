import { useEffect } from 'react';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { useNavigate } from 'react-router-dom';
import { registerAndroidPushToken } from '../../api/pushDeviceApi';
import { useAuthStore } from '../../store/authStore';

export default function AndroidPush() {
  const userId = useAuthStore((state) => state.user?._id);
  const navigate = useNavigate();

  useEffect(() => {
    if (!userId || Capacitor.getPlatform() !== 'android' || import.meta.env.VITE_ANDROID_PUSH !== 'true') return;

    const listeners: PluginListenerHandle[] = [];
    let disposed = false;
    const add = async (handle: Promise<PluginListenerHandle>) => {
      const listener = await handle;
      if (disposed) await listener.remove();
      else listeners.push(listener);
    };

    async function register() {
      await add(PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
        const { rideId, type } = notification.data ?? {};
        const user = useAuthStore.getState().user;
        if (!user || user._id !== userId || !/^[a-f0-9]{24}$/i.test(rideId ?? '')) return;
        if (user.role === 'driver') {
          navigate(type === 'chat_message' ? `/driver?chat=${rideId}` : `/driver?ride=${rideId}`);
        } else if (user.role === 'user') {
          navigate(`/offers/${rideId}${type === 'chat_message' ? '?chat=1' : ''}`);
        }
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
  }, [navigate, userId]);

  return null;
}
