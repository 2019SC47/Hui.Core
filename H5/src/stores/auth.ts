import { defineStore } from 'pinia';

import * as authApi from '@/api/modules/auth';
import type { TokenDto } from '@/api/modules/auth';
import { resetUserCaches } from '@/utils/userCache';

// 资源前缀对齐 Core 约定（aster），见 agents交流/20260925-123027
const TOKEN_KEY = 'aster:token';
const REFRESH_TOKEN_KEY = 'aster:refresh-token';
const REFRESH_EXPIRES_AT_KEY = 'aster:refresh-expires-at';
const USER_ID_KEY = 'aster:user-id';
const ACCOUNT_KEY = 'aster:account';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    // 会话代数：登录成功和 reset 时递增，请求层据此判定响应是否属于已切换掉的会话
    sessionGeneration: 0,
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
      this.applySession(token, account);
    },
    /** 注册成功即已登录：Core 的 register 与 login 返回同一个 TokenDto，这里复用同一套落地语义 */
    async register(loginName: string, password: string, nickname: string) {
      const name = loginName.trim();
      const token = await authApi.register(name, password, nickname.trim());
      // 登录接口同时接受 Account 与 LoginName，注册后用户手上的可用凭证就是登录名
      this.applySession(token, name);
    },
    /** 新会话落地：Token 覆盖旧账号残留，代数递增后上一个会话的在途响应会被请求层丢弃 */
    applySession(token: TokenDto, account: string) {
      this.applyToken(token);
      this.sessionGeneration += 1;
      resetUserCaches();
      this.account = account;
      localStorage.setItem(ACCOUNT_KEY, account);
    },
    /** 用当前 Refresh Token 换新 Token 并持久化，失败返回 false（旧 Token 已被 Core 轮换作废）。续期仍是同一会话，不递增代数，否则其它在途请求的正常响应会被误丢弃 */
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
      // 递增代数放在清空字段之前：在途请求的响应回来时会被请求层判定为旧会话并静默丢弃
      this.sessionGeneration += 1;
      // 401 失效与注销账号都不经过页面，用户级缓存只能在这里统一清掉，否则下个账号会沿用上一个账号的资料
      resetUserCaches();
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
