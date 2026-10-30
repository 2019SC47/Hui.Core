import { get, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

// -------------------------------------------------------------
// 1. 空间动态管理 (/api/v1/admin/space/posts)
// -------------------------------------------------------------
export interface SpacePostItem {
  id: string
  userId: string
  userName: string
  userAvatar?: string
  content: string
  visibility: number // 0: 公开, 1: 仅自己可见, 2: 仅好友可见
  images: string[]
  likeCount: number
  commentCount: number
  createdAt: string
}

export interface SpacePostQueryRequest extends PagedRequest {
  keyword?: string
  userId?: string
  visibility?: number
}

// -------------------------------------------------------------
// 2. 空间动态评论管理 (/api/v1/admin/space/comments)
// -------------------------------------------------------------
export interface SpaceCommentItem {
  id: string
  postId: string
  userId: string
  userName: string
  userAvatar?: string
  content: string
  createdAt: string
}


// 接口方法
export async function getAdminSpacePostsApi(params: SpacePostQueryRequest): Promise<PagedResult<SpacePostItem>> {
  return get<PagedResult<SpacePostItem>>('/admin/space/posts', params as Record<string, unknown>)
}

export async function deleteAdminSpacePostApi(id: string): Promise<void> {
  return del<void>(`/admin/space/posts/${id}`)
}

export interface SpaceCommentQueryRequest extends PagedRequest {
  postId?: string
}

export async function getAdminSpaceCommentsApi(postId?: string): Promise<SpaceCommentItem[]> {
  return get<SpaceCommentItem[]>('/admin/space/comments', postId ? { postId } : undefined)
}

export async function getAdminSpaceCommentsPageApi(params?: SpaceCommentQueryRequest): Promise<PagedResult<SpaceCommentItem>> {
  return get<PagedResult<SpaceCommentItem>>('/admin/space/comments/page', params as Record<string, unknown>)
}

export async function deleteAdminSpaceCommentApi(id: string): Promise<void> {
  return del<void>(`/admin/space/comments/${id}`)
}
