import { get, put, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

let mockPodcasts: PodcastItem[] = [
  {
    id: 'pd-1',
    title: 'PEMS 技术电台 · 第 1 期：统一单仓库的取舍',
    cover: 'https://images.unsplash.com/photo-1478737270239-2f02b77fc618?w=320&q=80',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    category: '技术电台',
    audioUrl: 'https://cdn.example.com/audio/pd-1.mp3',
    duration: 2438,
    episodeCount: 12,
    playCount: 8620,
    subscribeCount: 421,
    description: '聊聊单仓库多端复用的收益与代价，以及我们为什么选择 SqlSugar。',
    status: 'published',
    publishedAt: '2026-09-25 08:00:00',
    createdAt: '2026-09-25 07:30:00'
  },
  {
    id: 'pd-2',
    title: '深夜代码随笔：工程师的长期主义',
    cover: null,
    authorId: '018f0000-0000-7000-8000-000000000002',
    authorName: '普通技术人员',
    category: '随笔',
    audioUrl: 'https://cdn.example.com/audio/pd-2.mp3',
    duration: 1120,
    episodeCount: 3,
    playCount: 1280,
    subscribeCount: 96,
    description: '关于技术积累与个人成长的碎碎念。',
    status: 'auditing',
    publishedAt: null,
    createdAt: '2026-09-26 10:40:00'
  }
]

export async function getPodcastsApi(params: PodcastQueryRequest): Promise<PagedResult<PodcastItem>> {
  if (isMock) {
    let list = [...mockPodcasts]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(p => p.title.toLowerCase().includes(kw) || p.authorName.toLowerCase().includes(kw))
    }
    if (params.status) {
      list = list.filter(p => p.status === params.status)
    }
    if (params.category) {
      list = list.filter(p => p.category === params.category)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({ totalCount: list.length, items: list.slice(start, start + pageSize) })
  }
  return get<PagedResult<PodcastItem>>('/admin/podcast/podcasts', params as Record<string, unknown>)
}

export async function updatePodcastStatusApi(id: string, status: PodcastStatus): Promise<void> {
  if (isMock) {
    const item = mockPodcasts.find(p => p.id === id)
    if (item) item.status = status
    return Promise.resolve()
  }
  return put<void>(`/admin/podcast/podcasts/${id}/status`, { status })
}

export async function deletePodcastApi(id: string): Promise<void> {
  if (isMock) {
    mockPodcasts = mockPodcasts.filter(p => p.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/podcast/podcasts/${id}`)
}
