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

/**
 * 扫码登录（服务端契约见 Core AuthController /api/v1/auth/qr/*）：
 * - create 匿名取码，二维码图由服务端渲染成 SVG 返回，前端不引二维码库；
 * - state 轮询，token 失效时服务端直接回 expired 而不是抛错；
 * - exchange 一次性消费，成功返回 TokenDto，失败为裸 401。
 */
export type QrLoginState = 'pending' | 'scanned' | 'confirmed' | 'canceled' | 'consumed' | 'expired';

export interface QrCreateDto {
  token: string;
  qrContent: string;
  qrImageSvg: string;
  expiresAt: string;
  pollIntervalSeconds: number;
}

export interface QrStateDto {
  state: QrLoginState;
  expiresAt: string;
  userId?: string;
  nickname?: string;
  avatar?: string;
}

export async function createQrLogin(): Promise<QrCreateDto> {
  return await http.post<QrCreateDto, QrCreateDto>(
    '/v1/auth/qr/create',
    {},
    { skipAuthRefresh: true },
  );
}

export async function getQrLoginState(token: string): Promise<QrStateDto> {
  return await http.get<QrStateDto, QrStateDto>('/v1/auth/qr/state', {
    params: { token },
    skipAuthRefresh: true,
  });
}

export async function exchangeQrLogin(token: string): Promise<TokenDto> {
  return await http.post<TokenDto, TokenDto>(
    '/v1/auth/qr/exchange',
    { token },
    { skipAuthRefresh: true },
  );
}
