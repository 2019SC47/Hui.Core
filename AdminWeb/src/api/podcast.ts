import { get, put, del } from '@/utils/request'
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
