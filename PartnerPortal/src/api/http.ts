import axios, { type AxiosRequestConfig, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { createStaleCompanyError, isStaleCompanyError, shouldDiscardCompanyResponse } from './company-scope'

export { isStaleCompanyError }

export function reportRequestError(error: unknown, fallback: string) {
  if (isStaleCompanyError(error)) return
  const err = error as {
    response?: { data?: { message?: string; error?: { message?: string } } }
    message?: string
  }
  ElMessage.error(err.response?.data?.message || err.response?.data?.error?.message || err.message || fallback)
}

declare module 'axios' {
  interface AxiosRequestConfig {
    skipCompanyScope?: boolean
    partnerCompanyId?: string | null
  }
}

type CompanyScopedConfig = InternalAxiosRequestConfig & {
  skipCompanyScope?: boolean
  partnerCompanyId?: string | null
}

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
    const scoped = config as CompanyScopedConfig
    const token = localStorage.getItem('partner_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    if (!scoped.skipCompanyScope && activeCompanyId) {
      config.headers['X-Partner-Company-Id'] = activeCompanyId
      scoped.partnerCompanyId = activeCompanyId
    }

    return config
  },
  (error) => Promise.reject(error)
)

function discardIfCompanyChanged(config: AxiosRequestConfig | undefined) {
  const sentCompanyId = (config as CompanyScopedConfig | undefined)?.partnerCompanyId
  if (shouldDiscardCompanyResponse(sentCompanyId, activeCompanyId)) {
    return Promise.reject(createStaleCompanyError())
  }
  return null
}

http.interceptors.response.use(
  (response: AxiosResponse<ApiResponse>) => {
    const discarded = discardIfCompanyChanged(response.config)
    if (discarded) return discarded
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
    if (isStaleCompanyError(error)) {
      return Promise.reject(error)
    }
    const discarded = discardIfCompanyChanged(error.config)
    if (discarded) return discarded
    if (error.response?.status === 401) {
      localStorage.removeItem('partner_token')
      localStorage.removeItem('partner_company_id')
      if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/invitations/accept')) {
        ElMessage.warning('会话已失效，请重新登录。')
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`
      } else {
        const msg = error.response?.data?.message || error.response?.data?.error?.message || '账号或密码错误，或账号不可用。'
        ElMessage.error(msg)
      }
    } else {
      const msg = error.response?.data?.message || error.response?.data?.error?.message || error.message || '网络请求异常'
      ElMessage.error(msg)
    }
    return Promise.reject(error)
  }
)

export default http
