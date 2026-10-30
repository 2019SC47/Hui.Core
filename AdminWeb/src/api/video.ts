import { get, post, put, del } from '@/utils/request'
import type { PagedResult } from '@/types/api'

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

export async function getVideosApi(params: VideoQueryRequest): Promise<PagedResult<VideoItem>> {
  return get<PagedResult<VideoItem>>('/admin/video/videos', params as Record<string, unknown>)
}

export async function updateVideoStatusApi(id: string, status: VideoStatus): Promise<void> {
  return put<void>(`/admin/video/videos/${id}/status`, { status })
}

export async function deleteVideoApi(id: string): Promise<void> {
  return del<void>(`/admin/video/videos/${id}`)
}

export async function getVideoCommentsApi(params: VideoCommentQueryRequest): Promise<PagedResult<VideoCommentItem>> {
  return get<PagedResult<VideoCommentItem>>('/admin/video/comments', params as Record<string, unknown>)
}

export async function toggleVideoCommentTopApi(id: string, isTop: boolean): Promise<void> {
  return put<void>(`/admin/video/comments/${id}/top`, { isTop })
}

export async function toggleVideoCommentStatusApi(id: string, status: 'normal' | 'hidden'): Promise<void> {
  return post<void>(`/admin/video/comments/${id}/status`, { status })
}

export async function deleteVideoCommentApi(id: string): Promise<void> {
  return del<void>(`/admin/video/comments/${id}`)
}

export async function getDanmakuApi(params: DanmakuQueryRequest): Promise<PagedResult<DanmakuItem>> {
  return get<PagedResult<DanmakuItem>>('/admin/video/danmaku', params as Record<string, unknown>)
}

export async function toggleDanmakuEnabledApi(id: string, enabled: boolean): Promise<void> {
  return put<void>(`/admin/video/danmaku/${id}/enabled`, { enabled })
}

export async function deleteDanmakuApi(id: string): Promise<void> {
  return del<void>(`/admin/video/danmaku/${id}`)
}

// 4. 视频分类 VideoCategory (/api/v1/admin/video/categories)
export interface VideoCategoryItem {
  id: string
  name: string
  sort: number
  enabled: boolean
}

export interface SaveVideoCategoryInput {
  id?: string | null
  name: string
  sort: number
  enabled: boolean
}

export async function getVideoCategoriesApi(): Promise<VideoCategoryItem[]> {
  return get<VideoCategoryItem[]>('/admin/video/categories')
}

export async function saveVideoCategoryApi(input: SaveVideoCategoryInput): Promise<string> {
  return post<string>('/admin/video/categories/save', input)
}

export async function deleteVideoCategoryApi(id: string): Promise<void> {
  return del<void>(`/admin/video/categories/${id}`)
}

