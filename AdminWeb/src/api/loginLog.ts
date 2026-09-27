import { get } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export const LoginPlatforms = {
  Public: 'public',
  Internal: 'internal'
} as const

export interface LoginLogItem {
  id: string
  userId?: string | null
  account: string
  platform: string
  success: boolean
  failureReason?: string | null
  ip?: string | null
  userAgent?: string | null
  createdAt: string
}

export interface LoginLogQueryRequest {
  userId?: string
  account?: string
  platform?: string
  success?: boolean
  startAt?: string
  endAt?: string
  pageIndex?: number
  pageSize?: number
}

export async function getLoginLogsApi(params: LoginLogQueryRequest): Promise<PagedResult<LoginLogItem>> {
  return get<PagedResult<LoginLogItem>>('/admin/system/login-logs', params as Record<string, unknown>)
}
