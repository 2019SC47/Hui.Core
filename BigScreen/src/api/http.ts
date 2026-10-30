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
    if (!envelope.success) throw new Error(envelope.msg || '数据读取失败')
    return envelope.data
  }
  return data
}

http.interceptors.response.use(response => unwrapResponse(response.data), async (error: AxiosError<unknown>) => {
  const config = error.config as (InternalAxiosRequestConfig & { _isRetry?: boolean }) | undefined
  if (error.response?.status === 401 && config && !isAuthRequest(config.url)) {
    if (!config._isRetry) {
      config._isRetry = true
      const accessToken = await refreshAccessToken()
      if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`
        return http(config)
      }
      redirectToLogin()
    } else {
      // 刷新后仍 401：凭据已彻底失效，继续报错只会让大屏停在失败态
      redirectToLogin()
    }
  }
  const message = extractErrorMessage(error.response?.data) || describeFailure(error)
  return Promise.reject(new Error(message))
})

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY)
  if (!refreshToken) return null
  try {
    return await beginRefresh(refreshToken)
  } catch {
    return null
  }
}

/** 服务端没给可读消息时的兜底，区分断网/无权限/服务端错误，不能都落到「暂无数据」 */
function describeFailure(error: AxiosError<unknown>): string {
  if (!error.response) return '网络连接中断，将按轮询间隔自动重试'
  const status = error.response.status
  if (status === 401) return '登录已过期，请重新登录'
  if (status === 403) return '当前账号无权限查看该数据'
  if (status >= 500) return '服务暂时不可用，将自动重试'
  return `数据读取失败（HTTP ${status}）`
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
  window.location.href = `/login?redirect=${redirect}&reason=expired`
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
