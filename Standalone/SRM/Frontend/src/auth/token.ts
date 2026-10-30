const TOKEN_KEY = 'aster_srm_token'
const REFRESH_KEY = 'aster_srm_refresh_token'
const ORG_KEY = 'aster_srm_org'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string, refreshToken?: string, orgId?: string): void {
  localStorage.setItem(TOKEN_KEY, token)
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
  if (orgId) localStorage.setItem(ORG_KEY, orgId)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(ORG_KEY)
}

export function isLoggedIn(): boolean {
  return Boolean(getToken())
}
