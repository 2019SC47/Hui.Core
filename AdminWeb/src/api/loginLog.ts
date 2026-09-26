import { get } from '@/utils/request'
import type { PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockLoginLogs: LoginLogItem[] = [
  {
    id: 'll-1',
    userId: '018f0000-0000-7000-8000-000000000001',
    account: 'admin',
    platform: 'public',
    success: true,
    failureReason: null,
    ip: '192.168.1.108',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128.0',
    createdAt: '2026-09-26 08:30:12'
  },
  {
    id: 'll-2',
    userId: null,
    account: 'bad_actor_99',
    platform: 'public',
    success: false,
    failureReason: '账号已被平台黑名单封禁',
    ip: '10.0.4.15',
    userAgent: 'python-requests/2.32',
    createdAt: '2026-09-26 08:12:44'
  },
  {
    id: 'll-3',
    userId: '018f0000-0000-7000-8000-000000000004',
    account: 'E000123',
    platform: 'internal',
    success: true,
    failureReason: null,
    ip: '172.16.8.20',
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) Safari/605.1',
    createdAt: '2026-09-26 07:55:03'
  },
  {
    id: 'll-4',
    userId: null,
    account: 'unknown',
    platform: 'public',
    success: false,
    failureReason: '账号或密码错误',
    ip: '203.0.113.77',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6) Mobile/15E148',
    createdAt: '2026-09-25 23:41:19'
  }
]

export async function getLoginLogsApi(params: LoginLogQueryRequest): Promise<PagedResult<LoginLogItem>> {
  if (isMock) {
    let list = [...mockLoginLogs]
    if (params.account) {
      const kw = params.account.toLowerCase()
      list = list.filter(l => l.account.toLowerCase().includes(kw))
    }
    if (params.platform) {
      list = list.filter(l => l.platform === params.platform)
    }
    if (params.success !== undefined && params.success !== null) {
      list = list.filter(l => l.success === params.success)
    }
    if (params.startAt) {
      list = list.filter(l => l.createdAt >= params.startAt!)
    }
    if (params.endAt) {
      list = list.filter(l => l.createdAt <= params.endAt!)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<LoginLogItem>>('/admin/system/login-logs', params as Record<string, unknown>)
}
