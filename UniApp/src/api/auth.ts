import { API_PATHS } from '@/config';
import type { AuthTokens } from '@/api/types';
import { request } from '@/utils/request';

/** account 可以是 sys_user.account 或 sys_user.login_name。 */
export interface LoginInput {
  account: string;
  password: string;
}

export function login(input: LoginInput): Promise<AuthTokens> {
  return request<AuthTokens>({ url: API_PATHS.login, method: 'POST', data: { ...input }, anonymous: true });
}

export function logout(refreshToken: string): Promise<void> {
  return request<void>({
    url: API_PATHS.logout,
    method: 'POST',
    data: { refreshToken },
    anonymous: true,
  });
}
