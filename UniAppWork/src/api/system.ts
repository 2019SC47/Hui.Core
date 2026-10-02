import { API_PATHS } from '@/config';
import { get, post, request } from '@/utils/request';
import type { AuthTokens } from '@/api/types';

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

/** GET /api/v1/system/orgs/mine：当前员工的组织归属（含公司 / 一级部门 / 部门名称）。 */
export interface InternalOrg {
  employeeId: string;
  orgId: string;
  orgName: string;
  topDeptId: string;
  topDeptName: string;
  deptId: string;
  deptName: string;
}

export function listMyOrgs(): Promise<InternalOrg[]> {
  return get<InternalOrg[]>(API_PATHS.orgsMine);
}

/** 免密切换组织：返回重签的 TokenDto，调用方负责替换本地会话。 */
export function switchOrg(orgId: string): Promise<AuthTokens> {
  return post<AuthTokens>(API_PATHS.orgsSwitch, { orgId });
}
