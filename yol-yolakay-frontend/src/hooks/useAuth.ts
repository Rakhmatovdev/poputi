import { useAuthStore } from '../store/authStore';
import { getAndroidPushToken } from '../api/pushDeviceApi';
import { authApi } from '../api/authApi';

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isProfileComplete = useAuthStore((s) => s.isProfileComplete);
  const logout = useAuthStore((s) => s.logout);
  const updateUser = useAuthStore((s) => s.updateUser);

  const handleLogout = async () => {
    try {
      await authApi.logout(useAuthStore.getState().refreshToken, getAndroidPushToken());
    } catch {
      // silently fail
    } finally {
      logout();
    }
  };

  return {
    user,
    isAuthenticated,
    isProfileComplete,
    logout: handleLogout,
    updateUser,
    role: user?.role,
    isDriver: user?.role === 'driver',
    isAdmin: user?.role === 'admin' || user?.role === 'moderator',
    isUser: user?.role === 'user',
  };
}
