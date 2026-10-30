import axios, { type AxiosRequestConfig } from 'axios'
import { clearTokens, getToken } from '../auth'

export interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

export interface PageResult<T> {
  items: T[]
  totalCount: number
  pageIndex: number
  pageSize: number
}

export class ApiError extends Error {
  code: number
  status?: number
  traceId?: string

  constructor(code: number, message: string, status?: number, traceId?: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.traceId = traceId
  }

  get isForbidden(): boolean {
    return this.status === 403 || this.code === 403
  }
}

const client = axios.create({
  baseURL: '/api/v1',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json;charset=UTF-8' }
})

client.interceptors.request.use(config => {
  const token = getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

client.interceptors.response.use(
  response => {
    const body = response.data as ApiResponse<unknown>
    if (body && typeof body === 'object' && 'success' in body) {
      if (!body.success) {
        throw new ApiError(body.code, body.msg || '操作失败', response.status, readTraceId(response.headers))
      }
      return body.data
    }
    return response.data
  },
  error => {
    const response = error.response
    const body = response?.data as Partial<ApiResponse<unknown>> | undefined
    const status: number | undefined = response?.status
    const traceId = response ? readTraceId(response.headers) : undefined
    if (status === 401) {
      clearTokens()
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
      }
    }
    const message = body?.msg || (status === 403 ? '你没有执行该操作的权限' : '暂时无法完成请求，请稍后重试')
    return Promise.reject(new ApiError(body?.code ?? status ?? 0, message, status, traceId))
  }
)

function readTraceId(headers: Record<string, unknown> | undefined): string | undefined {
  const value = headers?.['x-trace-id'] ?? headers?.['X-Trace-Id']
  return typeof value === 'string' ? value : undefined
}

export function get<T>(url: string, params?: Record<string, unknown>, config?: AxiosRequestConfig): Promise<T> {
  return client.get(url, { params, ...config }) as unknown as Promise<T>
}

export function post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return client.post(url, data, config) as unknown as Promise<T>
}

export function put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return client.put(url, data, config) as unknown as Promise<T>
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof Error && error.message) return error.message
  return '暂时无法完成请求，请稍后重试'
}
