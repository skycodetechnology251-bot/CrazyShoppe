import { create } from 'zustand';
import { api, setToken, setUnauthorizedHandler } from '@/lib/api';
import { relinkPush } from '@/lib/push';
import type { User } from '@/lib/types';
import { secure } from './storage';

const KEY = 'cs_token';

interface AuthState {
  user: User | null;
  ready: boolean;
  restore: () => Promise<void>;
  signIn: (token: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: User) => void;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  ready: false,
  restore: async () => {
    try {
      const t = await secure.get(KEY);
      if (t) {
        setToken(t);
        const { user } = await api.me();
        set({ user });
      }
    } catch {
      // Offline or the token expired: keep browsing as a guest.
    } finally {
      set({ ready: true });
    }
  },
  signIn: async (token, user) => {
    setToken(token);
    await secure.set(KEY, token);
    set({ user });
    relinkPush();
  },
  signOut: async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    await secure.remove(KEY);
    set({ user: null });
    relinkPush();
  },
  refresh: async () => {
    if (!get().user) return;
    try {
      const { user } = await api.me();
      set({ user });
    } catch {
      // ignore
    }
  },
  setUser: (user) => set({ user }),
}));

setUnauthorizedHandler(() => {
  setToken(null);
  secure.remove(KEY);
  useAuth.setState({ user: null });
});
