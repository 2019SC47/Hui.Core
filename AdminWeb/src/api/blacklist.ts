import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

export const BlacklistTypes = {
  User: 'user',
  Ip: 'ip',
  Device: 'device'
} as const

export type BlacklistTypeValue = typeof BlacklistTypes[keyof typeof BlacklistTypes]

export interface BlacklistItem {
  id: string
  type: string
  userId?: string | null
  value?: string | null
  reason?: string | null
  expiresAt?: string | null
  enabled: boolean
  createdAt: string
}

export interface BlacklistQueryRequest extends PagedRequest {
  type?: string
  enabled?: boolean
}

export interface BlacklistSaveInput {
  id?: string | null
  type: string
  userId?: string | null
  value?: string | null
  reason?: string | null
  expiresAt?: string | null
  enabled: boolean
}

let mockBlacklist: BlacklistItem[] = [
  {
    id: 'bl-1',
    type: 'user',
    userId: '018f0000-0000-7000-8000-000000000099',
    value: 'bad_actor_99',
    reason: '发布违规垃圾信息，触发风控策略全局封禁',
    expiresAt: '2026-12-31 23:59:59',
    enabled: true,
    createdAt: '2026-09-24 10:00:00'
  },
  {
    id: 'bl-2',
    type: 'ip',
    userId: null,
    value: '192.168.1.188',
    reason: '高频暴力破解密码，安全中枢自动拦截封禁',
    expiresAt: null,
    enabled: true,
    createdAt: '2026-09-25 08:30:00'
  },
  {
    id: 'bl-3',
    type: 'device',
    userId: null,
    value: 'DEV-UUID-FA890123',
    reason: '撞库恶意设备指纹',
    expiresAt: '2026-10-01 00:00:00',
    enabled: true,
    createdAt: '2026-09-25 09:15:00'
  }
]

export async function getBlacklistApi(params: BlacklistQueryRequest): Promise<PagedResult<BlacklistItem>> {
  if (isMock) {
    let list = [...mockBlacklist]
    if (params.type) {
      list = list.filter(b => b.type === params.type)
    }
    if (params.enabled !== undefined && params.enabled !== null) {
      list = list.filter(b => b.enabled === params.enabled)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      pageIndex,
      pageSize,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<BlacklistItem>>('/admin/system/blacklist', params as Record<string, unknown>)
}

export async function saveBlacklistApi(data: BlacklistSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockBlacklist.findIndex(b => b.id === data.id)
      if (idx !== -1) {
        mockBlacklist[idx] = {
          ...mockBlacklist[idx],
          type: data.type,
          userId: data.userId,
          value: data.value,
          reason: data.reason,
          expiresAt: data.expiresAt,
          enabled: data.enabled
        }
        return Promise.resolve(data.id)
      }
    }
    const newId = `bl-${Date.now()}`
    mockBlacklist.push({
      id: newId,
      type: data.type,
      userId: data.userId,
      value: data.value,
      reason: data.reason,
      expiresAt: data.expiresAt,
      enabled: data.enabled,
      createdAt: new Date().toISOString()
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/system/blacklist/save', data)
}

export async function deleteBlacklistApi(id: string): Promise<void> {
  if (isMock) {
    mockBlacklist = mockBlacklist.filter(b => b.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/system/blacklist/${id}`)
}
