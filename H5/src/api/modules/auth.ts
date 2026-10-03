import http from '@/api/http';

/**
 * 对齐 Core System 认证接口（agents交流/20260925-123027）：
 * - POST /api/v1/auth/login：{ account, password }；
 * - POST /api/v1/auth/register：{ loginName, password, nickname? }，成功同样返回 TokenDto；
 * - POST /api/v1/auth/refresh：{ refreshToken }，旧 Token 刷新后作废轮换；
 * - 登录/刷新失败为裸 401（无响应体），注册失败带服务端业务文案，由拦截器逐字提示。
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

/**
 * 注册：POST /api/v1/auth/register，控制器 `[AllowAnonymous]`，返回与登录同一个 TokenDto，
 * 即注册成功后已经拿到访问与刷新令牌（AuthService.RegisterAsync 末尾走 CreateTokenAsync）。
 * 入参 loginName / password 必填，nickname 可空（Core 留空时用登录名兜底）；
 * 登录名 3-64、密码 6-128、登录名重名均由 Core 校验并抛业务文案，失败提示由拦截器逐字透出。
 * Account 由服务端生成为 U{userId}，客户端不参与；后续登录用登录名即可（login 同时接受 Account 与 LoginName）。
 */
export async function register(
  loginName: string,
  password: string,
  nickname?: string,
): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/register',
    { loginName, password, nickname: nickname || null },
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
 * 改密：需登录，200 + ApiResponse<object?>（data 为 null）。
 * Core 的校验是 `[Required]` + `StringLength(128, MinimumLength = 6)`，
 * 且 AuthService.ChangePasswordAsync 改哈希后会**删除该用户全部 Refresh Token**（AuthService.cs:240-242），
 * 当前设备的 access token 在有效期内仍可用，下一次刷新必然失败并被登出。
 */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await http.put<void, void>('/v1/auth/password', { currentPassword, newPassword });
}

/**
 * 下线全部设备：需登录，无请求体，200 + data null。
 * 实现是 RevokeAllRefreshTokensAsync，撤销该用户**所有** Refresh Token（含当前设备），
 * 因此当前设备不是立刻掉线，而是等 access token 过期后无法续期。
 */
export async function logoutAll(): Promise<void> {
  await http.post<void, void>('/v1/auth/logout-all');
}

/**
 * 注销账号：需登录，200 + data null。Core DeactivateAsync（AuthService.cs:295-330）的真实副作用：
 * 校验当前密码 → 账号 State 置 2（Deactivated）→ 删除该账号全部 Refresh Token → 从搜索索引移除该用户。
 * 不物理删除资料、登录名与历史内容，服务端也没有恢复端点，只能由管理员改状态。
 * Platform 不是 public 的账号会被拒绝「内部工作账号不能通过用户端注销，请联系管理员处理。」
 * 当前 access token 在有效期内仍然可用，客户端成功后必须自己清掉本地登录态。
 */
export async function deactivateAccount(currentPassword: string): Promise<void> {
  await http.post<void, void>('/v1/auth/deactivate', { currentPassword });
}
