import http from '@/api/http';

/**
 * 对齐 Core/modules/System 认证接口（agents交流/20260925-123027、docs/System用户端接口对接.md）：
 * - POST /api/v1/auth/login：{ account, password }，account 支持 sys_user.account 与 login_name；
 * - POST /api/v1/auth/register：{ loginName, password, nickname }，注册成功直接返回 TokenDto；
 * - POST /api/v1/auth/refresh：{ refreshToken }，刷新成功后旧 Refresh Token 作废（轮换）；
 * - 成功返回 TokenDto，登录失败为裸 401（无响应体）。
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
  return await http.post<TokenDto, TokenDto>('/v1/auth/login', { account, password }, { skipAuthRefresh: true });
}

export async function register(loginName: string, password: string, nickname: string): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/register',
    { loginName, password, nickname },
    { skipAuthRefresh: true },
  );
}

export async function refresh(refreshToken: string): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>('/v1/auth/refresh', { refreshToken }, { skipAuthRefresh: true });
}
