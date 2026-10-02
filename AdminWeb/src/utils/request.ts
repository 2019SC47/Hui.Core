import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, setToken, getRefreshToken, setRefreshToken, removeToken } from './auth'
import type { AbpErrorResponse, ApiResponse, TokenResult } from '@/types/api'

const request: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json;charset=UTF-8'
  }
})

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

// 是否正在刷新 Token 标识
let isRefreshing = false
// 挂起的重试请求队列
let retryRequests: Array<(token: string) => void> = []

// 响应拦截器
request.interceptors.response.use(
  (response: AxiosResponse) => {
    const traceId = response.headers['x-trace-id']
    if (traceId) {
      window.__lastTraceId = traceId
    }
    const body = response.data as ApiResponse<any> | any
    if (body && typeof body === 'object' && 'success' in body && 'code' in body && 'data' in body) {
      return (body as ApiResponse<any>).data
    }
    return body
  },
  async error => {
    const { config, response } = error
    const traceId = response?.headers?.['x-trace-id']
    if (traceId) {
      console.warn(`[API Error] TraceId: ${traceId}`)
    }

    if (response) {
      const status = response.status
      const data = response.data as AbpErrorResponse | undefined

      // 401 Unauthorized 统一处理：优先尝试无感刷新
      if (status === 401 && !config._isRetry) {
        // 如果是登录接口自身或刷新接口自身返回 401，直接失败跳转登录
        const isAuthUrl =
          config.url?.includes('/auth/login') ||
          config.url?.includes('/auth/refresh') ||
          config.url?.includes('/internal/auth/prepare')
        const refreshToken = getRefreshToken()

        if (!isAuthUrl && refreshToken) {
          if (!isRefreshing) {
            isRefreshing = true
            config._isRetry = true

            try {
              // 发起无感刷新
              const res = await axios.post<ApiResponse<TokenResult>>(
                `${import.meta.env.VITE_API_BASE_URL || '/api/v1'}/auth/refresh`,
                { refreshToken },
                { headers: { 'Content-Type': 'application/json' } }
              )
              const tokenResult = res.data.data
              const newToken = tokenResult.accessToken
              setToken(newToken)
              if (tokenResult.refreshToken) {
                setRefreshToken(tokenResult.refreshToken)
              }

              // 执行挂起的请求
              retryRequests.forEach(cb => cb(newToken))
              retryRequests = []

              // 重放当前请求
              config.headers.Authorization = `Bearer ${newToken}`
              return request(config)
            } catch (refreshErr) {
              // 刷新失败，强制清空并跳转登录
              retryRequests = []
              removeToken()
              ElMessage.error('登录凭据已过期，请重新登录')
              if (!window.location.pathname.includes('/login')) {
                window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
              }
              return Promise.reject(refreshErr)
            } finally {
              isRefreshing = false
            }
          } else {
            // 正在刷新中，将当前请求排队挂起，等待新 Token 返回后重放
            return new Promise(resolve => {
              retryRequests.push((newToken: string) => {
                config._isRetry = true
                config.headers.Authorization = `Bearer ${newToken}`
                resolve(request(config))
              })
            })
          }
        } else {
          // 无 RefreshToken 或为登录接口报错
          removeToken()
          if (!isAuthUrl) {
            ElMessage.error('登录状态已失效，请重新登录')
            if (!window.location.pathname.includes('/login')) {
              window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
            }
          } else {
            ElMessage.error('账号或密码错误')
          }
          return Promise.reject(error)
        }
      }

      // 解析 ABP / ProblemDetails 错误信息
      let errorMessage =
        data?.msg ||
        data?.error?.message ||
        data?.error?.details ||
        (data as any)?.detail ||
        (data as any)?.title ||
        '请求服务异常'

      if (data?.error?.validationErrors && data.error.validationErrors.length > 0) {
        errorMessage = data.error.validationErrors.map(v => v.message).join('; ')
      }

      switch (status) {
        case 403:
          ElMessage.error(errorMessage || '您没有权限执行此操作')
          break
        case 404:
          ElMessage.error(errorMessage || '请求资源不存在')
          break
        case 500:
        default:
          ElMessage.error(errorMessage || '服务器内部错误')
          break
      }
    } else {
      ElMessage.error(error.message || '网络连接失败，请检查网络')
    }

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
