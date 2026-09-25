import http from '@/api/http';

/**
 * 对齐 Core/modules/System 认证接口（agents交流/20260925-123027）：
 * - POST /api/v1/auth/login：{ account, password }，account 支持 sys_user.account 与 login_name；
 * - POST /api/v1/auth/refresh：{ refreshToken }，刷新成功后旧 Refresh Token 作废（轮换）；
 * - 成功返回 TokenDto，失败为裸 401（无响应体）。
 */
export interface TokenDto {
  userId: string;
  tokenType: string;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface RegisterInput {
  loginName: string;
  password: string;
  nickname?: string;
}

export async function login(account: string, password: string): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/login',
    { account, password },
    { skipAuthRefresh: true },
  );
}

/** 注册成功直接返回 TokenDto，客户端无需再补一次登录 */
export async function register(input: RegisterInput): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/register',
    input,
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
