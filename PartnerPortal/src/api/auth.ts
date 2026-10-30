import http from './http'

export interface LoginInput {
  account: string
  password: string
}

export interface LoginResult {
  token: string
  refreshToken?: string
  expiresAt?: string
  userId?: string
  userName?: string
  displayName?: string
}

export function loginApi(input: LoginInput): Promise<LoginResult> {
  return http.post('/api/v1/auth/login', input, { skipCompanyScope: true })
}

export function acceptInvitationApi(token: string): Promise<{ companyId: string }> {
  return http.post(`/api/v1/partner/invitations/${encodeURIComponent(token)}/accept`, null, { skipCompanyScope: true })
}
