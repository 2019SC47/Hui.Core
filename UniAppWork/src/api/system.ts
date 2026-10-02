import { API_PATHS } from '@/config';
import { get, request } from '@/utils/request';

/** Core 文档承诺的稳定探活接口，返回纯文本 Healthy。 */
export function checkHealth(): Promise<string> {
  return request<string>({ url: API_PATHS.healthLive, anonymous: true });
}

/** GET /api/v1/auth/me 返回：身份字段与 TokenDto 对齐，员工/组织为空表示该账号未挂内部身份。 */
export interface AuthMe {
  userId: string;
  account: string;
  name: string;
  avatar?: string;
  platform: string;
  employeeId?: string;
  orgId?: string;
  topDeptId?: string;
  deptId?: string;
}

export function getAuthMe(): Promise<AuthMe> {
  return get<AuthMe>(API_PATHS.authMe);
}
