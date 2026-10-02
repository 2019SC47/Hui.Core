import http from '@/api/http';

/**
 * 对齐 Core/modules/System AuthController：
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

export interface AuthMeDto {
  userId: string;
  account: string;
  name: string;
  avatar: string | null;
  platform: string;
  employeeId: string | null;
  orgId: string | null;
  topDeptId: string | null;
  deptId: string | null;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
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

/** 撤销当前 Refresh Token；accessToken 失效时由 401 刷新链自动续期后重放 */
export async function logout(refreshToken: string): Promise<void> {
  await http.post<void, void>('/v1/auth/logout', { refreshToken });
}

/** 吊销该账号全部 Refresh Token，所有客户端下次请求都会被踢回登录 */
export async function logoutAll(): Promise<void> {
  await http.post<void, void>('/v1/auth/logout-all');
}

/** 修改密码；Core 侧成功后吊销全部 Refresh Token，前端需强制重新登录 */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await http.put<void, void>('/v1/auth/password', input);
}

/** 轻量会话校验：accessToken 失效时由 401 刷新链续期重放，刷新也失败则抛错 */
export async function getMe(): Promise<AuthMeDto> {
  return await http.get<AuthMeDto, AuthMeDto>('/v1/auth/me');
}
