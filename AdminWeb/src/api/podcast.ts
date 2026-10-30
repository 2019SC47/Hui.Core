import { get, post, put, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export type PodcastStatus = 'published' | 'auditing' | 'rejected' | 'offline'

export interface PodcastItem {
  id: string
  title: string
  cover?: string | null
  authorId: string
  authorName: string
  category?: string | null
  audioUrl: string
  duration: number
  episodeCount: number
  playCount: number
  subscribeCount: number
  description?: string | null
  status: PodcastStatus
  publishedAt?: string | null
  createdAt: string
}

export interface PodcastQueryRequest {
  keyword?: string
  status?: PodcastStatus
  category?: string
  pageIndex?: number
  pageSize?: number
}

export async function getPodcastsApi(params: PodcastQueryRequest): Promise<PagedResult<PodcastItem>> {
  return get<PagedResult<PodcastItem>>('/admin/podcast/podcasts', params as Record<string, unknown>)
}

export async function updatePodcastStatusApi(id: string, status: PodcastStatus): Promise<void> {
  return put<void>(`/admin/podcast/podcasts/${id}/status`, { status })
}

export async function deletePodcastApi(id: string): Promise<void> {
  return del<void>(`/admin/podcast/podcasts/${id}`)
}

// 播客分类 PodcastCategory (/api/v1/admin/podcast/categories)
export interface PodcastCategoryItem {
  id: string
  name: string
  sort: number
  enabled: boolean
}

export interface SavePodcastCategoryInput {
  id?: string | null
  name: string
  sort: number
  enabled: boolean
}

export async function getPodcastCategoriesApi(): Promise<PodcastCategoryItem[]> {
  return get<PodcastCategoryItem[]>('/admin/podcast/categories')
}

export async function savePodcastCategoryApi(input: SavePodcastCategoryInput): Promise<string> {
  return post<string>('/admin/podcast/categories/save', input)
}

export async function deletePodcastCategoryApi(id: string): Promise<void> {
  return del<void>(`/admin/podcast/categories/${id}`)
}

