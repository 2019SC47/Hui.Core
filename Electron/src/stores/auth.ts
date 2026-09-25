import { defineStore } from 'pinia';

import * as authApi from '@/api/modules/auth';
import type { TokenDto } from '@/api/modules/auth';
import * as userApi from '@/api/modules/user';
import { loadTokens, saveTokens } from '@/platform/desktop';
import { useAppStore } from '@/stores/app';
import type { DesktopAuthTokens } from '@shared/bridge';
import type { UserProfileDto } from '@/types/user';

function toTokens(token: TokenDto, account: string): DesktopAuthTokens {
  return {
    token: token.accessToken,
    refreshToken: token.refreshToken,
    refreshTokenExpiresAt: token.refreshTokenExpiresAt,
    userId: token.userId,
    account,
  };
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: '',
    refreshToken: '',
    refreshTokenExpiresAt: '',
    userId: '',
    account: '',
    profile: null as UserProfileDto | null,
    hydrated: false,
  }),
  getters: {
    isLogin: (state) => state.token !== '',
    displayName: (state) => state.profile?.nickname || state.profile?.name || state.account || '未登录',
    avatar: (state) => state.profile?.avatar ?? '',
  },
  actions: {
    /** Token 存在主进程加密文件里，启动时回填；失败按未登录处理 */
    async hydrate() {
      try {
        const tokens = await loadTokens();
        if (tokens?.token) {
          this.apply(tokens);
          await this.loadProfile();
        }
      } catch {
        this.reset();
      }
      this.hydrated = true;
    },
    async login(account: string, password: string) {
      const token = await authApi.login(account, password);
      await this.applyToken(token, account);
    },
    async register(loginName: string, password: string, nickname: string) {
      const token = await authApi.register(loginName, password, nickname);
      await this.applyToken(token, loginName);
    },
    async applyToken(token: TokenDto, account: string) {
      this.apply(toTokens(token, account));
      await saveTokens(toTokens(token, account));
      await useAppStore().rememberAccount(account);
      await this.loadProfile();
    },
    apply(tokens: DesktopAuthTokens) {
      this.token = tokens.token;
      this.refreshToken = tokens.refreshToken;
      this.refreshTokenExpiresAt = tokens.refreshTokenExpiresAt;
      this.userId = tokens.userId;
      this.account = tokens.account;
    },
    /** 用当前 Refresh Token 换新 Token 并持久化，失败返回 false（旧 Token 已被 Core 轮换作废） */
    async refreshTokens(): Promise<boolean> {
      if (!this.refreshToken) {
        return false;
      }
      try {
        const token = await authApi.refresh(this.refreshToken);
        const tokens = toTokens(token, this.account);
        this.apply(tokens);
        await saveTokens(tokens);
        return true;
      } catch {
        return false;
      }
    },
    async loadProfile() {
      try {
        this.profile = await userApi.getProfile();
        if (this.profile?.account) {
          this.account = this.profile.account;
        }
      } catch {
        // 资料接口失败不影响已建立的登录态
        this.profile = null;
      }
    },
    /** Core 暂未提供撤销接口，当前只清理本地凭证 */
    async logout() {
      this.reset();
      await saveTokens(null);
    },
    reset() {
      this.token = '';
      this.refreshToken = '';
      this.refreshTokenExpiresAt = '';
      this.userId = '';
      this.account = '';
      this.profile = null;
    },
  },
});
