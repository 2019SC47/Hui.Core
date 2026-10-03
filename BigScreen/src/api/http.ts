import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

const ACCESS_TOKEN_KEY = 'aster:bigscreen:access-token'
const REFRESH_TOKEN_KEY = 'aster:bigscreen:refresh-token'

interface RefreshTokenResult {
  accessToken: string
  refreshToken?: string
}

export const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json;charset=UTF-8' }
})

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

function unwrapResponse<T>(data: T | ApiResponse<T>): T {
  if (data && typeof data === 'object' && 'success' in data && 'data' in data) {
    const envelope = data as ApiResponse<T>
    if (!envelope.success) throw new Error(envelope.msg)
    return envelope.data
  }
  return data
}

function extractErrorMessage(data: unknown): string {
  if (!data || typeof data !== 'object') return ''
  const record = data as Record<string, unknown>
  if (typeof record.msg === 'string' && record.msg) return record.msg
  if (record.error && typeof record.error === 'object') {
    const error = record.error as Record<string, unknown>
    if (typeof error.message === 'string' && error.message) return error.message
  }
  if (typeof record.detail === 'string' && record.detail) return record.detail
  return ''
}

http.interceptors.response.use(response => unwrapResponse(response.data), async (error: AxiosError<unknown>) => {
  const config = error.config as (InternalAxiosRequestConfig & { _isRetry?: boolean }) | undefined
  if (error.response?.status === 401 && config && !config._isRetry && !isAuthRequest(config.url)) {
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
    if (refreshToken) {
      config._isRetry = true
      try {
        const accessToken = await beginRefresh(refreshToken)
        config.headers.Authorization = `Bearer ${accessToken}`
        return http(config)
      } catch {
        redirectToLogin()
      }
    } else {
      redirectToLogin()
    }
  }
  const message = extractErrorMessage(error.response?.data) || error.message
  return Promise.reject(new Error(message))
})

let refreshPromise: Promise<string> | null = null

function isAuthRequest(url?: string) {
  return !!url && (url.includes('/auth/prepare') || url.includes('/auth/login') || url.includes('/auth/refresh'))
}

function beginRefresh(refreshToken: string) {
  if (!refreshPromise) {
    refreshPromise = axios.post<ApiResponse<RefreshTokenResult>>('/api/v1/auth/refresh', { refreshToken })
      .then(response => {
        if (!response.data.success || !response.data.data?.accessToken) {
          throw new Error(response.data.msg || '刷新登录凭据失败')
        }
        const token = response.data.data
        setTokens(token.accessToken, token.refreshToken)
        return token.accessToken
      })
      .finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

function redirectToLogin() {
  clearTokens()
  if (window.location.pathname === '/login') return
  const redirect = encodeURIComponent(window.location.pathname + window.location.search)
  window.location.href = `/login?redirect=${redirect}`
}

export function setTokens(accessToken: string, refreshToken?: string) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
  if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
}

export function hasAccessToken() {
  return !!localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY)
}

export function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return http.get(url, { params }) as unknown as Promise<T>
}

export function post<T>(url: string, data?: unknown): Promise<T> {
  return http.post(url, data) as unknown as Promise<T>
}
