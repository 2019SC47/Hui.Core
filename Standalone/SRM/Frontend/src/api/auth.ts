import { get, post } from './client'

export interface LoginInput {
  account: string
  password: string
}

export interface InternalOrgOption {
  orgId: string
  orgName: string
  employeeId?: string
  deptName?: string
  jobTitle?: string
}

export interface InternalAuthPrepareResult {
  loginTicket: string
  expiresAt: string
  organizations: InternalOrgOption[]
}

export interface TokenResult {
  tokenType: string
  accessToken: string
  expiresIn: number
  refreshToken: string
  orgId?: string | null
}

/** 内部平台认证第一步：验证账号密码，取可登录组织。POST /api/v1/internal/auth/prepare */
export function prepareInternalAuthApi(params: LoginInput): Promise<InternalAuthPrepareResult> {
  return post<InternalAuthPrepareResult>('/v1/internal/auth/prepare', params)
}

/** 第二步：选组织身份换正式 Token（含 OrgId claim）。POST /api/v1/internal/auth/login */
export function internalLoginApi(params: { loginTicket: string; orgId: string }): Promise<TokenResult> {
  return post<TokenResult>('/v1/internal/auth/login', params)
}

/** POST /api/v1/auth/logout */
export function logoutApi(refreshToken: string | null): Promise<void> {
  return post<void>('/v1/auth/logout', { refreshToken })
}
