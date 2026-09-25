import { defineStore } from 'pinia';

import * as authApi from '@/api/modules/auth';
import type { UserInfo } from '@/api/modules/auth';

const TOKEN_KEY = 'pems:token';
const REFRESH_TOKEN_KEY = 'pems:refresh-token';
const USER_KEY = 'pems:user';

function readJson<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) ?? '',
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY) ?? '',
    userInfo: readJson<UserInfo>(USER_KEY),
  }),
  getters: {
    isLogin: (state) => state.token !== '',
  },
  actions: {
    async login(userName: string, password: string) {
      const result = await authApi.login(userName, password);
      this.token = result.token;
      this.refreshToken = result.refreshToken;
      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.setItem(REFRESH_TOKEN_KEY, result.refreshToken);
      this.userInfo = await authApi.fetchUserInfo();
      localStorage.setItem(USER_KEY, JSON.stringify(this.userInfo));
    },
    async logout() {
      await authApi.logout();
      this.reset();
    },
    reset() {
      this.token = '';
      this.refreshToken = '';
      this.userInfo = null;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },
  },
});
