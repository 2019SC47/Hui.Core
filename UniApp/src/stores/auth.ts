import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type LoginInput,
  type RegisterInput,
} from '@/api/auth';
import type { AuthTokens } from '@/api/types';
import { refreshSession } from '@/utils/request';
import {
  clearSession,
  getAccessToken,
  getAccessTokenExpiresAt,
  getAccount,
  getRefreshToken,
  getRefreshTokenExpiresAt,
  getUserId,
  hasSession,
  isAccessTokenExpired,
  saveSession,
} from '@/utils/token';

export const useAuthStore = defineStore('auth', () => {
  const account = ref(getAccount());
  const accessToken = ref(getAccessToken());
  const accessTokenExpiresAt = ref(getAccessTokenExpiresAt());
  const refreshTokenExpiresAt = ref(getRefreshTokenExpiresAt());
  const userId = ref(getUserId());

  const isLogin = computed(() => Boolean(accessToken.value) && hasSession());

  function applyTokens(tokens: AuthTokens, loginAccount?: string): void {
    saveSession(tokens, loginAccount);
    userId.value = tokens.userId;
    accessToken.value = tokens.accessToken;
    accessTokenExpiresAt.value = Date.now() + tokens.expiresIn * 1000;
    refreshTokenExpiresAt.value = Date.parse(tokens.refreshTokenExpiresAt);

    if (loginAccount) {
      account.value = loginAccount;
    }
  }

  function reset(): void {
    clearSession();
    accessToken.value = '';
    accessTokenExpiresAt.value = 0;
    refreshTokenExpiresAt.value = 0;
    account.value = '';
    userId.value = '';
  }

  function syncFromStorage(): void {
    accessToken.value = getAccessToken();
    accessTokenExpiresAt.value = getAccessTokenExpiresAt();
    refreshTokenExpiresAt.value = getRefreshTokenExpiresAt();
    userId.value = getUserId();
  }

  /** 主动刷新；失败即视为会话失效。 */
  async function refresh(): Promise<boolean> {
    const refreshed = await refreshSession();
    if (!refreshed) {
      reset();
      return false;
    }

    syncFromStorage();
    return true;
  }

  /** 冷启动时 Access Token 已过期但 Refresh Token 仍有效，则先换一组新 Token。 */
  async function restore(): Promise<void> {
    if (!hasSession()) {
      reset();
      return;
    }

    syncFromStorage();

    if (!accessToken.value || isAccessTokenExpired()) {
      await refresh();
    }
  }

  async function login(input: LoginInput): Promise<void> {
    const tokens = await loginRequest(input);
    applyTokens(tokens, input.account);
  }

  /**
   * 注册成功后直接建立会话，和登录走同一条 applyTokens → saveSession 链路；
   * 新用户 userId 与本地不同，会话代数在 saveSession 内部递增，这里不重复处理。
   */
  async function register(input: RegisterInput): Promise<void> {
    const tokens = await registerRequest(input);
    applyTokens(tokens, input.loginName);
  }

  async function logout(): Promise<void> {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await logoutRequest(refreshToken);
      }
    } finally {
      reset();
    }
  }

  return {
    account,
    accessToken,
    accessTokenExpiresAt,
    refreshTokenExpiresAt,
    userId,
    isLogin,
    restore,
    refresh,
    login,
    register,
    logout,
    // 注销账号后本机必须立刻清掉会话，但不能走 logout：服务端的 Refresh Token 已被删光，再发一次退出请求没有意义。
    reset,
  };
});
