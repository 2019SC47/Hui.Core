import axios, { type AxiosRequestConfig, type AxiosResponse } from 'axios'
import { ElMessage } from 'element-plus'

export interface ApiResponse<T = any> {
  code: number
  message?: string
  data: T
  traceId?: string
}

let activeCompanyId: string | null = null

export function setActiveCompanyId(companyId: string | null) {
  activeCompanyId = companyId
}

export function getActiveCompanyId(): string | null {
  return activeCompanyId
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
})

http.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('partner_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    if (activeCompanyId) {
      config.headers['X-Partner-Company-Id'] = activeCompanyId
    }

    return config
  },
  (error) => Promise.reject(error)
)

http.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const res = response.data
    // ABP or Custom ApiResponse convention: code === 200 or code === 0 or HTTP 200 with data
    if (res && typeof res.code === 'number') {
      if (res.code === 200 || res.code === 0) {
        return res.data
      }
      const msg = res.message || '业务操作失败'
      ElMessage.error(msg)
      return Promise.reject(new Error(msg))
    }
    return response.data
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('partner_token')
      localStorage.removeItem('partner_company_id')
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/invitations/accept')) {
        ElMessage.warning('会话已失效，请重新登录。')
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
      }
    } else {
      const msg = error.response?.data?.message || error.response?.data?.error?.message || error.message || '网络请求异常'
      ElMessage.error(msg)
    }
    return Promise.reject(error)
  }
)

export default http
