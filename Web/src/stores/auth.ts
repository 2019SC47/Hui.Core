import { defineStore } from 'pinia';

import * as authApi from '@/api/modules/auth';
import type { TokenDto } from '@/api/modules/auth';

// 资源前缀对齐 Core 最新约定（aster），见 agents交流/20260925-123027
const TOKEN_KEY = 'aster:token';
const REFRESH_TOKEN_KEY = 'aster:refresh-token';
const REFRESH_EXPIRES_AT_KEY = 'aster:refresh-expires-at';
const ACCOUNT_KEY = 'aster:account';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) ?? '',
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY) ?? '',
    refreshTokenExpiresAt: localStorage.getItem(REFRESH_EXPIRES_AT_KEY) ?? '',
    account: localStorage.getItem(ACCOUNT_KEY) ?? '',
  }),
  getters: {
    isLogin: (state) => state.token !== '',
    /** TokenDto 未携带用户 Id，暂从 JWT sub 解析（Core AuthService 写入 user.Id）；/auth/me 落地后替换 */
    userId: (state): string => {
      if (!state.token) {
        return '';
      }
      try {
        const payload = state.token.split('.')[1] ?? '';
        const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
        const claims = JSON.parse(json) as { sub?: string };
        return claims.sub ?? '';
      } catch {
        return '';
      }
    },
  },
  actions: {
    async login(account: string, password: string) {
      const token = await authApi.login(account, password);
      this.applyToken(token);
      this.account = account;
      localStorage.setItem(ACCOUNT_KEY, account);
    },
    /** 用当前 Refresh Token 换新 Token 并持久化，失败返回 false（旧 Token 已被 Core 轮换作废） */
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
      localStorage.setItem(TOKEN_KEY, token.accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, token.refreshToken);
      localStorage.setItem(REFRESH_EXPIRES_AT_KEY, token.refreshTokenExpiresAt);
    },
    /** Core 服务端撤销接口未提供，当前仅本地清除 */
    logout() {
      this.reset();
    },
    reset() {
      this.token = '';
      this.refreshToken = '';
      this.refreshTokenExpiresAt = '';
      this.account = '';
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(REFRESH_EXPIRES_AT_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
    },
  },
});
