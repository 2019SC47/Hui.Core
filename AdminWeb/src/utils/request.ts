import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, setToken, getRefreshToken, setRefreshToken, removeToken } from './auth'
import type { ApiErrorEnvelope, ApiResponse, TokenResult } from '@/types/api'

const request: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json;charset=UTF-8'
  }
})

/** success=false 的业务失败，调用方可按 code 做机器判断 */
export class BusinessError extends Error {
  code: number

  constructor(code: number, msg: string) {
    super(msg)
    this.name = 'BusinessError'
    this.code = code
  }
}

// 请求拦截器
request.interceptors.request.use(
  config => {
    const token = getToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

/**
 * 无感刷新共享 Promise：并发 401 只发起一次刷新请求，
 * 成功返回新 Token、失败整体 reject，所有等待者都会被结算，不遗留悬挂 Promise。
 */
let refreshPromise: Promise<string> | null = null

function redirectToLogin(message: string) {
  removeToken()
  ElMessage.error(message)
  if (!window.location.pathname.includes('/login')) {
    window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
  }
}

async function doRefresh(): Promise<string> {
  const refreshToken = getRefreshToken()
  try {
    const res = await axios.post<ApiResponse<TokenResult>>(
      `${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/auth/refresh`,
      { refreshToken },
      { timeout: 15000, headers: { 'Content-Type': 'application/json' } }
    )
    if (!res.data?.success || !res.data.data?.accessToken) {
      throw new Error(res.data?.msg || '刷新失败')
    }
    const tokenResult = res.data.data
    setToken(tokenResult.accessToken)
    if (tokenResult.refreshToken) {
      setRefreshToken(tokenResult.refreshToken)
    }
    return tokenResult.accessToken
  } catch (err) {
    redirectToLogin('登录凭据已过期，请重新登录')
    throw err
  }
}

function beginRefresh(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

function isAuthUrl(url?: string): boolean {
  return (
    !!url &&
    (url.includes('/auth/login') ||
      url.includes('/auth/refresh') ||
      url.includes('/internal/auth/prepare') ||
      url.includes('/internal/auth/login'))
  )
}

// 响应拦截器
request.interceptors.response.use(
  (response: AxiosResponse) => {
    const traceId = response.headers['x-trace-id']
    if (traceId) {
      window.__lastTraceId = traceId
    }
    const body = response.data as ApiResponse<any> | any
    if (body && typeof body === 'object' && 'success' in body && 'code' in body && 'data' in body) {
      if (!body.success) {
        const msg = body.msg || '操作失败'
        ElMessage.error(msg)
        return Promise.reject(new BusinessError(body.code, msg))
      }
      return body.data
    }
    return body
  },
  async error => {
    if (axios.isCancel(error)) return Promise.reject(error)
    const { config, response } = error
    const traceId = response?.headers?.['x-trace-id']
    if (traceId) {
      console.warn(`[API Error] TraceId: ${traceId}`)
    }

    if (!response) {
      ElMessage.error(error.message || '网络连接失败，请检查网络')
      return Promise.reject(error)
    }

    const status = response.status
    let data = response.data as ApiErrorEnvelope | undefined

    // 401 统一处理：优先尝试无感刷新；登录/刷新接口自身的 401 直接失败
    if (status === 401) {
      if (!config._isRetry && !isAuthUrl(config.url) && getRefreshToken()) {
        config._isRetry = true
        try {
          const newToken = await beginRefresh()
          config.headers.Authorization = `Bearer ${newToken}`
          return request(config)
        } catch (refreshErr) {
          return Promise.reject(refreshErr)
        }
      }

      if (isAuthUrl(config.url)) {
        const msg = data?.msg || '账号或密码错误'
        const authError = new BusinessError(data?.code ?? 401, msg)
        Object.assign(authError, { response: (error as { response?: unknown }).response })
        ElMessage.error(msg)
        return Promise.reject(authError)
      } else {
        redirectToLogin('登录状态已失效，请重新登录')
      }
      return Promise.reject(error)
    }

    // 文件流接口失败时响应体仍是 JSON 包络（如导出 400/429），解析出真实业务原因
    if (data instanceof Blob && data.type.includes('application/json')) {
      try {
        data = JSON.parse(await data.text()) as ApiErrorEnvelope
      } catch {
        // 保持原始 Blob，走通用文案
      }
    }

    // 有包络时把服务端真实原因带给页面（BusinessError 保留 response，供守卫与页面判断状态码）
    if (data?.msg) {
      const businessError = new BusinessError(data.code ?? 0, data.msg)
      Object.assign(businessError, { response: (error as { response?: unknown }).response })
      ElMessage.error(data.msg)
      return Promise.reject(businessError)
    }

    // 错误文案统一取包络 msg（ABP error.message 旧形状已收口，不再兼容）
    ElMessage.error('请求服务异常')
    return Promise.reject(error)
  }
)

declare global {
  interface Window {
    __lastTraceId?: string
  }
}

export default request

// 泛型便捷请求方法
export function get<T = any>(url: string, params?: Record<string, unknown>, config?: AxiosRequestConfig): Promise<T> {
  return request.get(url, { params, ...config }) as unknown as Promise<T>
}

export function post<T = any>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return request.post(url, data, config) as unknown as Promise<T>
}

export function put<T = any>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return request.put(url, data, config) as unknown as Promise<T>
}

export function del<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return request.delete(url, config) as unknown as Promise<T>
}
