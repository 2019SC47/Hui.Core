import { API_PATHS } from '@/config';
import type { AuthTokens } from '@/api/types';
import { request } from '@/utils/request';

/** account 可以是 sys_user.account 或 sys_user.login_name。 */
export interface LoginInput {
  account: string;
  password: string;
}

/** 与 Core 的 RegisterInput 对齐；昵称可空，留空时服务端用登录名兜底。 */
export interface RegisterInput {
  loginName: string;
  password: string;
  nickname?: string;
}

export function login(input: LoginInput): Promise<AuthTokens> {
  return request<AuthTokens>({ url: API_PATHS.login, method: 'POST', data: { ...input }, anonymous: true });
}

/**
 * 注册即登录：服务端 RegisterAsync 内部走 CreateTokenAsync，返回和登录同一个 TokenDto。
 * Account 由服务端生成为 U{userId}，LoginName 才是用户自己填的登录名。
 */
export function register(input: RegisterInput): Promise<AuthTokens> {
  return request<AuthTokens>({ url: API_PATHS.register, method: 'POST', data: { ...input }, anonymous: true });
}

export function logout(refreshToken: string): Promise<void> {
  return request<void>({
    url: API_PATHS.logout,
    method: 'POST',
    data: { refreshToken },
    anonymous: true,
  });
}

/**
 * 修改密码：成功是 200 + ApiResponse（data 为 null），Core 没有 NoContent 端点。
 * 服务端 ChangePasswordAsync 会连带删除该用户全部 Refresh Token（含本机），
 * 当前 Access Token 只能自然过期，之后必须重新登录。
 */
export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return request<void>({ url: API_PATHS.changePassword, method: 'PUT', data: { currentPassword, newPassword } });
}

/** 下线其他设备：无 body，成功是 200 + ApiResponse（data 为 null）。撤销该用户全部 Refresh Token，本机在 Access 到期前仍可用。 */
export function logoutAll(): Promise<void> {
  return request<void>({ url: API_PATHS.logoutAll, method: 'POST' });
}

/**
 * 注销账号：校验当前密码后把 State 置为 Deactivated，删除全部 Refresh Token，并把用户移出搜索索引。
 * 只有 Platform=public 的互联网账号可在用户端注销，内部工作账号被服务端拒绝；
 * 数据不物理删除，也没有用户端恢复接口，Access Token 仍会有效到自然过期，所以调用方要自己清掉本机登录态。
 */
export function deactivateAccount(currentPassword: string): Promise<void> {
  return request<void>({ url: API_PATHS.deactivate, method: 'POST', data: { currentPassword } });
}

/** 手机已扫码：让网页端把二维码状态推进到「待手机确认」，用户还没授权。 */
export function scanQrLogin(token: string): Promise<void> {
  return request<void>({ url: API_PATHS.qrLogin.scan, method: 'POST', data: { token } });
}

/** 手机二次确认：授权后网页端即可用同一 token 换取登录态。 */
export function confirmQrLogin(token: string): Promise<void> {
  return request<void>({ url: API_PATHS.qrLogin.confirm, method: 'POST', data: { token } });
}

/** 拒绝本次登录：网页端轮询到 canceled 后停止等待。 */
export function cancelQrLogin(token: string): Promise<void> {
  return request<void>({ url: API_PATHS.qrLogin.cancel, method: 'POST', data: { token } });
}
