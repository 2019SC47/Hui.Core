import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'

interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

const ACCESS_TOKEN_KEY = 'aster:bigscreen:access-token'
const REFRESH_TOKEN_KEY = 'aster:bigscreen:refresh-token'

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

http.interceptors.response.use(response => {
  const body = response.data as ApiResponse<unknown> | unknown
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    const envelope = body as ApiResponse<unknown>
    if (!envelope.success) throw new Error(envelope.msg)
    return envelope.data
  }
  return body
}, (error: AxiosError<ApiResponse<unknown>>) => {
  const message = error.response?.data?.msg || error.message
  return Promise.reject(new Error(message))
})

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

export function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  return http.get(url, { params }) as unknown as Promise<T>
}

export function post<T>(url: string, data?: unknown): Promise<T> {
  return http.post(url, data) as unknown as Promise<T>
}
