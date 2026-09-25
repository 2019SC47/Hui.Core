import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, removeToken } from './auth'
import type { AbpErrorResponse } from '@/types/api'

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

// 响应拦截器
request.interceptors.response.use(
  (response: AxiosResponse) => {
    const traceId = response.headers['x-trace-id']
    if (traceId) {
      // 记录 traceId 便于排查
      window.__lastTraceId = traceId
    }
    // Core 规范：成功直接返回 DTO 数据，不包额外统一包装
    return response.data
  },
  error => {
    const { response } = error
    const traceId = response?.headers?.['x-trace-id']
    if (traceId) {
      console.warn(`[API Error] TraceId: ${traceId}`)
    }

    if (response) {
      const status = response.status
      const data = response.data as AbpErrorResponse | undefined

      // 解析 ABP / ProblemDetails 错误信息
      let errorMessage =
        data?.error?.message ||
        data?.error?.details ||
        (data as any)?.detail ||
        (data as any)?.title ||
        '请求服务异常'

      // 若有验证错误详情
      if (data?.error?.validationErrors && data.error.validationErrors.length > 0) {
        errorMessage = data.error.validationErrors.map(v => v.message).join('; ')
      }

      switch (status) {
        case 401:
          ElMessage.error('登录状态已失效，请重新登录')
          removeToken()
          // 避免多次跳转
          if (!window.location.pathname.includes('/login')) {
            window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
          }
          break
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
