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

// Mock 数据源
let mockGames: GameListItem[] = [
  {
    id: '018f0000-0000-7000-8000-000000000301',
    title: '黑神话：悟空 (Black Myth: Wukong)',
    coverUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200&q=80',
    developer: 'Game Science',
    publisher: 'Game Science',
    releaseDate: '2024-08-20',
    steamAppId: 2358720,
    platforms: ['PC', 'PS5'],
    originalPrice: 268,
    currentPrice: 268,
    discountRate: 0,
    followersCount: 12840,
    status: 'online',
    syncSource: 'steam',
    lastSyncAt: '2026-09-25 12:00:00',
    creationTime: '2026-08-20 10:00:00'
  },
  {
    id: '018f0000-0000-7000-8000-000000000302',
    title: '艾尔登法环 (ELDEN RING)',
    coverUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=200&q=80',
    developer: 'FromSoftware',
    publisher: 'Bandai Namco',
    releaseDate: '2022-02-25',
    steamAppId: 1245620,
    platforms: ['PC', 'PS5', 'Xbox'],
    originalPrice: 298,
    currentPrice: 198,
    discountRate: 34,
    followersCount: 35120,
    status: 'online',
    syncSource: 'steam',
    lastSyncAt: '2026-09-25 12:00:00',
    creationTime: '2026-08-20 10:00:00'
  },
  {
    id: '018f0000-0000-7000-8000-000000000303',
    title: '赛博朋克 2077 (Cyberpunk 2077)',
    coverUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=200&q=80',
    developer: 'CD PROJEKT RED',
    publisher: 'CD PROJEKT RED',
    releaseDate: '2020-12-10',
    steamAppId: 1091500,
    platforms: ['PC', 'PS5', 'Xbox'],
    originalPrice: 298,
    currentPrice: 149,
    discountRate: 50,
    followersCount: 28900,
    status: 'online',
    syncSource: 'steam',
    lastSyncAt: '2026-09-25 12:00:00',
    creationTime: '2026-08-20 10:00:00'
  }
]

export function getGameListApi(params: GameQueryRequest): Promise<PagedResult<GameListItem>> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    let list = [...mockGames]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(g => ((g.title || g.name) && (g.title || g.name)!.toLowerCase().includes(kw)) || (g.developer && g.developer.toLowerCase().includes(kw)))
    }
    if (params.platform) {
      list = list.filter(g => Array.isArray(g.platforms) && g.platforms.some((p: any) => typeof p === 'string' ? p === params.platform : p.platform === params.platform))
    }
    if (params.status) {
      list = list.filter(g => g.status === params.status)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }

  return get<PagedResult<GameListItem>>('/admin/games', params as Record<string, unknown>)
}

export function saveGameApi(data: Partial<GameListItem>): Promise<string> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const newId = data.id || `game-${Date.now()}`
    return Promise.resolve(newId)
  }
  return post<string>('/admin/games/save', data)
}

export function syncSteamCatalogApi(): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    return Promise.resolve()
  }
  return post<void>('/admin/games/sync-steam')
}
