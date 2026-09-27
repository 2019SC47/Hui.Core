import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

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

export async function getBlacklistApi(params: BlacklistQueryRequest): Promise<PagedResult<BlacklistItem>> {
  return get<PagedResult<BlacklistItem>>('/admin/system/blacklist', params as Record<string, unknown>)
}

export async function saveBlacklistApi(data: BlacklistSaveInput): Promise<string> {
  return post<string>('/admin/system/blacklist/save', data)
}

export async function deleteBlacklistApi(id: string): Promise<void> {
  return del<void>(`/admin/system/blacklist/${id}`)
}
