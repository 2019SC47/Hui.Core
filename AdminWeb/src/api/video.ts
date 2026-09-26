import { get, post, put, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 1. 视频主体 Video (/api/v1/admin/video/videos)
// -------------------------------------------------------------
export type VideoStatus = 'published' | 'auditing' | 'rejected' | 'offline'

export interface VideoItem {
  id: string
  title: string
  cover?: string | null
  authorId: string
  authorName: string
  category?: string | null
  duration: number
  playCount: number
  likeCount: number
  commentCount: number
  danmakuCount: number
  status: VideoStatus
  publishedAt?: string | null
  createdAt: string
}

export interface VideoQueryRequest {
  keyword?: string
  status?: VideoStatus
  category?: string
  pageIndex?: number
  pageSize?: number
}

// -------------------------------------------------------------
// 2. 视频评论 VideoComment (/api/v1/admin/video/comments)
// -------------------------------------------------------------
export interface VideoCommentItem {
  id: string
  videoId: string
  videoTitle: string
  authorId: string
  authorName: string
  authorAvatar?: string | null
  content: string
  likeCount: number
  replyCount: number
  isTop: boolean
  status: 'normal' | 'hidden'
  createdAt: string
}

export interface VideoCommentQueryRequest {
  keyword?: string
  videoId?: string
  status?: 'normal' | 'hidden'
  onlyTop?: boolean
  pageIndex?: number
  pageSize?: number
}

// -------------------------------------------------------------
// 3. 弹幕 Danmaku (/api/v1/admin/video/danmaku)
// -------------------------------------------------------------
export type DanmakuMode = 'scroll' | 'top' | 'bottom'

export interface DanmakuItem {
  id: string
  videoId: string
  videoTitle: string
  authorId: string
  authorName: string
  content: string
  time: number
  color?: string | null
  mode: DanmakuMode
  enabled: boolean
  createdAt: string
}

export interface DanmakuQueryRequest {
  keyword?: string
  videoId?: string
  mode?: DanmakuMode
  enabled?: boolean
  pageIndex?: number
  pageSize?: number
}

let mockVideos: VideoItem[] = [
  {
    id: 'v-1',
    title: 'PEMS 多端统一后端架构实战：从 SqlSugar 到 ABP 模块化',
    cover: 'https://images.unsplash.com/photo-1516259762381-22954d7d3ad2?w=320&q=80',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    category: '技术分享',
    duration: 1286,
    playCount: 12840,
    likeCount: 862,
    commentCount: 134,
    danmakuCount: 421,
    status: 'published',
    publishedAt: '2026-09-25 14:20:00',
    createdAt: '2026-09-25 13:40:00'
  },
  {
    id: 'v-2',
    title: 'Vue 3 中后台高信息密度排版设计思路',
    cover: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=320&q=80',
    authorId: '018f0000-0000-7000-8000-000000000002',
    authorName: '普通技术人员',
    category: '前端设计',
    duration: 754,
    playCount: 5320,
    likeCount: 318,
    commentCount: 57,
    danmakuCount: 96,
    status: 'auditing',
    publishedAt: null,
    createdAt: '2026-09-26 09:05:00'
  },
  {
    id: 'v-3',
    title: '（违规）外链引流演示视频',
    cover: null,
    authorId: '018f0000-0000-7000-8000-000000000003',
    authorName: '某营销账号',
    category: '其他',
    duration: 122,
    playCount: 87,
    likeCount: 1,
    commentCount: 0,
    danmakuCount: 0,
    status: 'rejected',
    publishedAt: null,
    createdAt: '2026-09-24 22:10:00'
  }
]

let mockVideoComments: VideoCommentItem[] = [
  {
    id: 'vc-1',
    videoId: 'v-1',
    videoTitle: 'PEMS 多端统一后端架构实战：从 SqlSugar 到 ABP 模块化',
    authorId: '018f0000-0000-7000-8000-000000000004',
    authorName: '开发测试员',
    authorAvatar: null,
    content: 'SqlSugar 与 ABP 的整合部分讲得非常清晰，尤其是工作单元那段。',
    likeCount: 46,
    replyCount: 3,
    isTop: true,
    status: 'normal',
    createdAt: '2026-09-25 15:02:00'
  },
  {
    id: 'vc-2',
    videoId: 'v-1',
    videoTitle: 'PEMS 多端统一后端架构实战：从 SqlSugar 到 ABP 模块化',
    authorId: '018f0000-0000-7000-8000-000000000005',
    authorName: '某访客',
    authorAvatar: null,
    content: '加群领取资料的链接已经失效了，麻烦更新一下。',
    likeCount: 2,
    replyCount: 0,
    isTop: false,
    status: 'hidden',
    createdAt: '2026-09-25 16:30:00'
  },
  {
    id: 'vc-3',
    videoId: 'v-2',
    videoTitle: 'Vue 3 中后台高信息密度排版设计思路',
    authorId: '018f0000-0000-7000-8000-000000000004',
    authorName: '开发测试员',
    authorAvatar: null,
    content: '紧凑模式的表格行高确实舒服多了，已在自己的项目里照做。',
    likeCount: 12,
    replyCount: 1,
    isTop: false,
    status: 'normal',
    createdAt: '2026-09-26 10:15:00'
  }
]

let mockDanmaku: DanmakuItem[] = [
  {
    id: 'dm-1',
    videoId: 'v-1',
    videoTitle: 'PEMS 多端统一后端架构实战：从 SqlSugar 到 ABP 模块化',
    authorId: '018f0000-0000-7000-8000-000000000004',
    authorName: '开发测试员',
    content: '这里讲得真好，收藏了！',
    time: 42,
    color: '#ffffff',
    mode: 'scroll',
    enabled: true,
    createdAt: '2026-09-25 15:10:00'
  },
  {
    id: 'dm-2',
    videoId: 'v-1',
    videoTitle: 'PEMS 多端统一后端架构实战：从 SqlSugar 到 ABP 模块化',
    authorId: '018f0000-0000-7000-8000-000000000005',
    authorName: '某访客',
    content: '前三分钟全是广告，建议直接跳到 3:00',
    time: 18,
    color: '#ff5252',
    mode: 'scroll',
    enabled: false,
    createdAt: '2026-09-25 15:22:00'
  },
  {
    id: 'dm-3',
    videoId: 'v-2',
    videoTitle: 'Vue 3 中后台高信息密度排版设计思路',
    authorId: '018f0000-0000-7000-8000-000000000004',
    authorName: '开发测试员',
    content: '前排学习',
    time: 5,
    color: '#ffffff',
    mode: 'top',
    enabled: true,
    createdAt: '2026-09-26 10:20:00'
  }
]

export async function getVideosApi(params: VideoQueryRequest): Promise<PagedResult<VideoItem>> {
  if (isMock) {
    let list = [...mockVideos]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(v => v.title.toLowerCase().includes(kw) || v.authorName.toLowerCase().includes(kw))
    }
    if (params.status) {
      list = list.filter(v => v.status === params.status)
    }
    if (params.category) {
      list = list.filter(v => v.category === params.category)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({ totalCount: list.length, items: list.slice(start, start + pageSize) })
  }
  return get<PagedResult<VideoItem>>('/admin/video/videos', params as Record<string, unknown>)
}

export async function updateVideoStatusApi(id: string, status: VideoStatus): Promise<void> {
  if (isMock) {
    const item = mockVideos.find(v => v.id === id)
    if (item) item.status = status
    return Promise.resolve()
  }
  return put<void>(`/admin/video/videos/${id}/status`, { status })
}

export async function deleteVideoApi(id: string): Promise<void> {
  if (isMock) {
    mockVideos = mockVideos.filter(v => v.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/video/videos/${id}`)
}

export async function getVideoCommentsApi(params: VideoCommentQueryRequest): Promise<PagedResult<VideoCommentItem>> {
  if (isMock) {
    let list = [...mockVideoComments]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(c => c.content.toLowerCase().includes(kw) || c.authorName.toLowerCase().includes(kw))
    }
    if (params.videoId) {
      list = list.filter(c => c.videoId === params.videoId)
    }
    if (params.status) {
      list = list.filter(c => c.status === params.status)
    }
    if (params.onlyTop) {
      list = list.filter(c => c.isTop)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({ totalCount: list.length, items: list.slice(start, start + pageSize) })
  }
  return get<PagedResult<VideoCommentItem>>('/admin/video/comments', params as Record<string, unknown>)
}

export async function toggleVideoCommentTopApi(id: string, isTop: boolean): Promise<void> {
  if (isMock) {
    const item = mockVideoComments.find(c => c.id === id)
    if (item) item.isTop = isTop
    return Promise.resolve()
  }
  return put<void>(`/admin/video/comments/${id}/top`, { isTop })
}

export async function toggleVideoCommentStatusApi(id: string, status: 'normal' | 'hidden'): Promise<void> {
  if (isMock) {
    const item = mockVideoComments.find(c => c.id === id)
    if (item) item.status = status
    return Promise.resolve()
  }
  return post<void>(`/admin/video/comments/${id}/status`, { status })
}

export async function deleteVideoCommentApi(id: string): Promise<void> {
  if (isMock) {
    mockVideoComments = mockVideoComments.filter(c => c.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/video/comments/${id}`)
}

export async function getDanmakuApi(params: DanmakuQueryRequest): Promise<PagedResult<DanmakuItem>> {
  if (isMock) {
    let list = [...mockDanmaku]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(d => d.content.toLowerCase().includes(kw) || d.authorName.toLowerCase().includes(kw))
    }
    if (params.videoId) {
      list = list.filter(d => d.videoId === params.videoId)
    }
    if (params.mode) {
      list = list.filter(d => d.mode === params.mode)
    }
    if (params.enabled !== undefined && params.enabled !== null) {
      list = list.filter(d => d.enabled === params.enabled)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({ totalCount: list.length, items: list.slice(start, start + pageSize) })
  }
  return get<PagedResult<DanmakuItem>>('/admin/video/danmaku', params as Record<string, unknown>)
}

export async function toggleDanmakuEnabledApi(id: string, enabled: boolean): Promise<void> {
  if (isMock) {
    const item = mockDanmaku.find(d => d.id === id)
    if (item) item.enabled = enabled
    return Promise.resolve()
  }
  return put<void>(`/admin/video/danmaku/${id}/enabled`, { enabled })
}

export async function deleteDanmakuApi(id: string): Promise<void> {
  if (isMock) {
    mockDanmaku = mockDanmaku.filter(d => d.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/video/danmaku/${id}`)
}
