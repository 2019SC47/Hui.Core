import { STORAGE_KEYS, TOKEN_REFRESH_AHEAD_MS } from '@/config';
import type { AuthTokens } from '@/api/types';
import { readStorage, removeStorage, writeStorage } from '@/utils/storage';

/**
 * 会话代数：纯内存计数器，不能落 storage，否则冷启动会拿到上一次的数值。
 * 退出登录与切换账号让它 +1，请求层据此判断已经发出的 uni.request 回调回来时
 * 数据还属不属于当前会话；同一账号的 Token 续期不递增。
 */
let sessionGeneration = 0;

export function getSessionGeneration(): number {
  return sessionGeneration;
}

export function bumpSessionGeneration(): void {
  sessionGeneration += 1;
}

/**
 * 会话失效有两个入口：退出登录和 401 结算，两者都汇到 clearSession。
 * 持有账号数据的 store 在模块加载时登记清空方法，请求层不必反向依赖 store，也就不会绕成循环引用。
 */
type SessionCacheReset = () => void;

const sessionCacheResets = new Set<SessionCacheReset>();

export function registerSessionCacheReset(reset: SessionCacheReset): void {
  sessionCacheResets.add(reset);
}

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
  // 只有换了人才作废旧会话：刷新轮换 Token 也是走这里，但同一账号的在途请求结果仍然有效，
  // 若每次续期都递增代数，并发加载时其它接口的正常响应会被整批误丢弃。
  if (readStorage<string>(STORAGE_KEYS.userId, '') !== tokens.userId) {
    bumpSessionGeneration();
  }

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
  bumpSessionGeneration();
  Object.values(STORAGE_KEYS).forEach(removeStorage);
  sessionCacheResets.forEach((reset) => reset());
}

/** 用于界面展示，避免把完整 Token 暴露出来。 */
export function maskToken(token: string): string {
  if (!token) {
    return '无';
  }

  return `${token.slice(0, 6)}****${token.slice(-4)}`;
}
