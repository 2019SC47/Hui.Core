import axios, { type AxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'

export interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

export const TOKEN_KEY = 'aster:hrm:token'

export const apiClient = axios.create({ baseURL: '/api/v1', timeout: 30000 })

apiClient.interceptors.request.use(config => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  response => response,
  error => {
    const status = error?.response?.status
    const msg = error?.response?.data?.msg
    if (status === 401) {
      ElMessage.error(msg || '登录已失效，请在右上角重新填入凭据')
    } else if (status === 403) {
      ElMessage.error(msg || '无权限执行该操作')
    } else {
      ElMessage.error(msg || error?.message || '请求失败')
    }
    return Promise.reject(error)
  }
)

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token: string) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.request<ApiResponse<T>>(config)
  const body = response.data
  if (body && typeof body === 'object' && 'success' in body) {
    if (!body.success) {
      throw new Error(body.msg || '请求失败')
    }
    return body.data
  }
  return body as unknown as T
}

export function get<T>(url: string, params?: Record<string, unknown>) {
  return request<T>({ url, method: 'get', params })
}

export function post<T>(url: string, data?: unknown) {
  return request<T>({ url, method: 'post', data })
}
