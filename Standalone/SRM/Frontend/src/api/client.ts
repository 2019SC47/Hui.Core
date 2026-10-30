import axios from 'axios'
import { getToken, clearToken } from '../auth/token'

export interface ApiResponse<T> {
  success: boolean
  msg: string
  code: number
  data: T
}

export const apiClient = axios.create({ baseURL: '/api', timeout: 30000 })

apiClient.interceptors.request.use((config) => {
  const token = getToken()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken()
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  }
)

export class ApiError extends Error {
  constructor(
    message: string,
    public httpStatus: number,
    public bizCode: number
  ) {
    super(message)
  }
}

/** 调用真实接口并解包 ApiResponse；业务失败抛 ApiError（msg 为服务端原文）。 */
export async function request<T>(config: {
  method: 'GET' | 'POST'
  url: string
  params?: object
  data?: unknown
}): Promise<T> {
  let response: { status: number; data: unknown }
  try {
    response = await apiClient.request(config)
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      response = { status: error.response.status, data: error.response.data }
    } else {
      throw error
    }
  }
  const body = response.data as ApiResponse<T> | null
  if (!body || !body.success) {
    const message = body?.msg || `请求失败（HTTP ${response.status}）`
    throw new ApiError(message, response.status, body?.code ?? 0)
  }
  return body.data
}

export function get<T>(url: string, params?: object): Promise<T> {
  return request<T>({ method: 'GET', url, params })
}

export function post<T>(url: string, data?: unknown): Promise<T> {
  return request<T>({ method: 'POST', url, data })
}
