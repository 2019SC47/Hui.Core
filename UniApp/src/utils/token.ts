import { STORAGE_KEYS, TOKEN_REFRESH_AHEAD_MS } from '@/config';
import type { AuthTokens } from '@/api/types';
import { readStorage, removeStorage, writeStorage } from '@/utils/storage';

function readNumber(key: string): number {
  const value = Number(readStorage<string>(key, ''));

  return Number.isFinite(value) ? value : 0;
}

function toUnixMillis(utcIso: string): number {
  const parsed = Date.parse(utcIso);

  return Number.isNaN(parsed) ? 0 : parsed;
}

export function getAccessToken(): string {
  return readStorage(STORAGE_KEYS.accessToken, '');
}

export function getRefreshToken(): string {
  return readStorage(STORAGE_KEYS.refreshToken, '');
}

export function getAccount(): string {
  return readStorage(STORAGE_KEYS.account, '');
}

/** 当前登录用户 Id，来自登录 / 刷新接口的 TokenDto.userId；未登录返回空串。 */
export function getUserId(): string {
  return readStorage(STORAGE_KEYS.userId, '');
}

export function getAccessTokenExpiresAt(): number {
  return readNumber(STORAGE_KEYS.accessTokenExpiresAt);
}

export function getRefreshTokenExpiresAt(): number {
  return readNumber(STORAGE_KEYS.refreshTokenExpiresAt);
}

/** 过期时间未记录时不预判，交给 401 兜底处理。 */
export function isAccessTokenExpired(): boolean {
  const expiresAt = getAccessTokenExpiresAt();

  return expiresAt > 0 && Date.now() >= expiresAt - TOKEN_REFRESH_AHEAD_MS;
}

export function isRefreshTokenExpired(): boolean {
  const expiresAt = getRefreshTokenExpiresAt();

  return expiresAt > 0 && Date.now() >= expiresAt;
}

export function saveSession(tokens: AuthTokens, account?: string): void {
  writeStorage(STORAGE_KEYS.userId, tokens.userId);
  writeStorage(STORAGE_KEYS.accessToken, tokens.accessToken);
  writeStorage(STORAGE_KEYS.accessTokenExpiresAt, String(Date.now() + tokens.expiresIn * 1000));
  writeStorage(STORAGE_KEYS.refreshToken, tokens.refreshToken);
  writeStorage(STORAGE_KEYS.refreshTokenExpiresAt, String(toUnixMillis(tokens.refreshTokenExpiresAt)));

  if (account) {
    writeStorage(STORAGE_KEYS.account, account);
  }
}

export function hasSession(): boolean {
  return Boolean(getRefreshToken()) && !isRefreshTokenExpired();
}

export function clearSession(): void {
  Object.values(STORAGE_KEYS).forEach(removeStorage);
}

/** 用于界面展示，避免把完整 Token 暴露出来。 */
export function maskToken(token: string): string {
  if (!token) {
    return '无';
  }

  return `${token.slice(0, 6)}****${token.slice(-4)}`;
}
