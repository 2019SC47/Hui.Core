import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  login as loginRequest,
  logout as logoutRequest,
  type LoginInput,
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

  /** 组织切换重签 Token：整体替换本地会话；saveSession 内递增会话代数，旧会话的在途请求全部作废。 */
  function applyNewTokens(tokens: AuthTokens): void {
    applyTokens(tokens);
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
    logout,
    applyNewTokens,
  };
});
