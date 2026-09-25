import { defineStore } from 'pinia';

import * as authApi from '@/api/modules/auth';
import type { TokenDto } from '@/api/modules/auth';

// 资源前缀对齐 Core 最新约定（aster），见 agents交流/20260925-123027
const TOKEN_KEY = 'aster:token';
const REFRESH_TOKEN_KEY = 'aster:refresh-token';
const REFRESH_EXPIRES_AT_KEY = 'aster:refresh-expires-at';
const USER_ID_KEY = 'aster:user-id';
const ACCOUNT_KEY = 'aster:account';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) ?? '',
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY) ?? '',
    refreshTokenExpiresAt: localStorage.getItem(REFRESH_EXPIRES_AT_KEY) ?? '',
    userId: localStorage.getItem(USER_ID_KEY) ?? '',
    account: localStorage.getItem(ACCOUNT_KEY) ?? '',
  }),
  getters: {
    isLogin: (state) => state.token !== '',
  },
  actions: {
    async login(account: string, password: string) {
      const token = await authApi.login(account, password);
      this.applyToken(token);
      this.account = account;
      localStorage.setItem(ACCOUNT_KEY, account);
    },
    /** 用当前 Refresh Token 换新 Token 并持久化，失败返回 false（旧 Token 已被 Core 轮换作废） */
    /** Core 注册成功直接返回 TokenDto，无需再调一次登录 */
    async register(loginName: string, password: string, nickname: string) {
      const token = await authApi.register({
        loginName,
        password,
        nickname: nickname.trim() || undefined,
      });
      this.applyToken(token);
      this.account = loginName;
      localStorage.setItem(ACCOUNT_KEY, loginName);
    },
    async refreshTokens(): Promise<boolean> {
      if (!this.refreshToken) {
        return false;
      }
      try {
        const token = await authApi.refresh(this.refreshToken);
        this.applyToken(token);
        return true;
      } catch {
        return false;
      }
    },
    applyToken(token: TokenDto) {
      this.token = token.accessToken;
      this.refreshToken = token.refreshToken;
      this.refreshTokenExpiresAt = token.refreshTokenExpiresAt;
      this.userId = token.userId;
      localStorage.setItem(TOKEN_KEY, token.accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, token.refreshToken);
      localStorage.setItem(REFRESH_EXPIRES_AT_KEY, token.refreshTokenExpiresAt);
      localStorage.setItem(USER_ID_KEY, token.userId);
    },
    async logout() {
      const refreshToken = this.refreshToken;
      try {
        if (refreshToken) {
          await authApi.logout(refreshToken);
        }
      } finally {
        this.reset();
      }
    },
    reset() {
      this.token = '';
      this.refreshToken = '';
      this.refreshTokenExpiresAt = '';
      this.userId = '';
      this.account = '';
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(REFRESH_EXPIRES_AT_KEY);
      localStorage.removeItem(USER_ID_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
    },
  },
});
