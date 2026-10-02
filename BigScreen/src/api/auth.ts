import { get, post } from './http'

export interface LoginOrg {
  orgId: string
  orgName: string
  employeeId?: string | null
  deptName?: string | null
  jobTitle?: string | null
}

export interface PrepareResult {
  loginTicket: string
  expiresAt: string
  organizations: LoginOrg[]
}

export interface TokenResult {
  accessToken: string
  refreshToken?: string
  accessTokenExpiresAt?: string
}

export interface AuthMe {
  userId: string
  account: string
  platform: string
  orgId?: string | null
  name?: string | null
  nickName?: string | null
}

export const prepareLogin = (account: string, password: string) =>
  post<PrepareResult>('/v1/internal/auth/prepare', { account, password })

export const loginWithOrg = (loginTicket: string, orgId: string) =>
  post<TokenResult>('/v1/internal/auth/login', { loginTicket, orgId })

export const getMe = () => get<AuthMe>('/v1/auth/me')
export const getMyPermissions = () => get<string[]>('/v1/system/permissions/me')
export const getMyOrgs = () => get<LoginOrg[]>('/v1/system/orgs/mine')
export const switchOrg = (orgId: string) => post<TokenResult>('/v1/system/orgs/switch', { orgId })
