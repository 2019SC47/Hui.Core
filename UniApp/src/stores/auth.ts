import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { login as loginRequest, type LoginInput } from '@/api/auth';
import type { AuthTokens } from '@/api/types';
import { refreshSession } from '@/utils/request';
import {
  clearSession,
  getAccessToken,
  getAccessTokenExpiresAt,
  getAccount,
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

  /** Core 暂未提供注销接口，退出只清理本地会话。 */
  function logout(): void {
    reset();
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
  };
});
