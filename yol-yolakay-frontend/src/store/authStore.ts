import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { EmergencyContact } from '../types';

interface User {
  _id: string;
  phoneNumber: string;
  firstName?: string;
  lastName?: string;
  role: 'user' | 'driver' | 'admin' | 'moderator';
  avatar?: string;
  gender?: 'male' | 'female' | null;
  emergencyContacts?: EmergencyContact[];
  autoShareSos?: boolean;
  blockedUsers?: string[];
  isVerified: boolean;
  isActive: boolean;
  isOnline: boolean;
  preferredLanguage: string;
  themePreference: 'light' | 'dark' | 'system';
  createdAt?: string;
}

interface AuthStore {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isProfileComplete: boolean;
  setUser: (user: User) => void;
  setAccessToken: (token: string) => void;
  setRefreshToken: (token: string) => void;
  setTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
  updateUser: (data: Partial<User>) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isProfileComplete: false,

      setUser: (user: User) => {
        const isProfileComplete = !!(user.firstName && user.lastName);
        set({ user, isAuthenticated: true, isProfileComplete });
      },

      setAccessToken: (token: string) => {
        set({ accessToken: token, isAuthenticated: true });
      },

      setRefreshToken: (token: string) => {
        set({ refreshToken: token });
      },

      setTokens: (accessToken: string, refreshToken: string) => {
        set({ accessToken, refreshToken, isAuthenticated: true });
      },

      logout: () => {
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
          isProfileComplete: false,
        });
      },

      updateUser: (data: Partial<User>) => {
        const currentUser = get().user;
        if (currentUser) {
          const updatedUser = { ...currentUser, ...data };
          const isProfileComplete = !!(updatedUser.firstName && updatedUser.lastName);
          set({ user: updatedUser, isProfileComplete });
        }
      },
    }),
    {
      name: 'yol-auth-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
        isProfileComplete: state.isProfileComplete,
      }),
    }
  )
);
