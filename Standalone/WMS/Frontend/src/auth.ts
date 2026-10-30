const TOKEN_KEY = 'wms.accessToken'
const REFRESH_TOKEN_KEY = 'wms.refreshToken'

export interface TokenResult {
  tokenType: string
  accessToken: string
  expiresIn: number
  refreshToken: string
  orgId?: string | null
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setTokens(token: TokenResult): void {
  localStorage.setItem(TOKEN_KEY, token.accessToken)
  if (token.refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, token.refreshToken)
}

export function clearTokens(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}
