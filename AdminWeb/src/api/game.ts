import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface GameListItem {
  id: string
  title?: string
  name?: string
  nameEn?: string
  coverUrl?: string
  cover?: string
  banner?: string
  developer?: string
  publisher?: string
  releaseDate?: string
  steamAppId?: number
  platforms?: string[] | { platform: string }[]
  originalPrice?: number
  currentPrice?: number
  discountRate?: number
  followersCount?: number
  followCount?: number
  status?: 'online' | 'offline'
  enabled?: boolean
  syncSource?: 'steam' | 'manual'
  lastSyncAt?: string
  lastSyncedAt?: string
  creationTime?: string
  createdAt?: string
}

export interface GameQueryRequest {
  keyword?: string
  platform?: string
  status?: string
  syncSource?: string
  pageIndex?: number
  pageSize?: number
}


export function getGameListApi(params: GameQueryRequest): Promise<PagedResult<GameListItem>> {

  return get<PagedResult<GameListItem>>('/admin/games', params as Record<string, unknown>)
}

export function saveGameApi(data: Partial<GameListItem>): Promise<string> {
  return post<string>('/admin/games/save', data)
}

export function syncSteamCatalogApi(): Promise<void> {
  return post<void>('/admin/games/sync-steam')
}
