import http from '@/api/http';

/**
 * 对齐 Core System 认证接口（agents交流/20260925-123027）：
 * - POST /api/v1/auth/login：{ account, password }；
 * - POST /api/v1/auth/refresh：{ refreshToken }，旧 Token 刷新后作废轮换；
 * - 失败为裸 401（无响应体）。
 */
export interface TokenDto {
  userId: string;
  tokenType: string;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export async function login(account: string, password: string): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/login',
    { account, password },
    { skipAuthRefresh: true },
  );
}

export async function refresh(refreshToken: string): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/refresh',
    { refreshToken },
    { skipAuthRefresh: true },
  );
}

export async function logout(refreshToken: string): Promise<void> {
  await http.post<void, void>(
    '/v1/auth/logout',
    { refreshToken },
    { skipAuthRefresh: true },
  );
}

/**
 * 改密：需登录，控制器成功返回 NoContent（204）。
 * Core 的校验是 `[Required]` + `StringLength(128, MinimumLength = 6)`，
 * 且 AuthService.ChangePasswordAsync 改哈希后会**删除该用户全部 Refresh Token**（AuthService.cs:240-242），
 * 当前设备的 access token 在有效期内仍可用，下一次刷新必然失败并被登出。
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await http.put<void, void>('/v1/auth/password', { currentPassword, newPassword });
}

/**
 * 下线全部设备：需登录，无请求体，成功 204。
 * 实现是 RevokeAllRefreshTokensAsync，撤销该用户**所有** Refresh Token（含当前设备），
 * 因此当前设备不是立刻掉线，而是等 access token 过期后无法续期。
 */
export async function logoutAll(): Promise<void> {
  await http.post<void, void>('/v1/auth/logout-all');
}
