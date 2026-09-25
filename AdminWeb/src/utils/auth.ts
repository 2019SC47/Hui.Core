import { storage } from './storage'

const TOKEN_KEY = 'access_token'
const REFRESH_TOKEN_KEY = 'refresh_token'

export function getToken(): string | undefined {
  return storage.get<string>(TOKEN_KEY)
}

export function setToken(token: string): void {
  storage.set(TOKEN_KEY, token)
}

export function getRefreshToken(): string | undefined {
  return storage.get<string>(REFRESH_TOKEN_KEY)
}

export function setRefreshToken(refreshToken: string): void {
  storage.set(REFRESH_TOKEN_KEY, refreshToken)
}

export function removeToken(): void {
  storage.remove(TOKEN_KEY)
  storage.remove(REFRESH_TOKEN_KEY)
}
