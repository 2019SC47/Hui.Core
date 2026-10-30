import { get, post, put, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

// -------------------------------------------------------------
// 1. 博客文章管理 (/api/v1/admin/blog/posts)
// -------------------------------------------------------------
export interface BlogPostItem {
  id: string
  authorId: string
  authorName?: string
  title: string
  summary?: string
  cover?: string
  status: number // 0: 草稿, 1: 已发布, 2: 隐藏
  publishedAt?: string
  createdAt?: string
  viewCount: number
  commentCount: number
  likeCount: number
  favoriteCount: number
  tags: string[]
}

export interface BlogPostQueryRequest extends PagedRequest {
  keyword?: string
  authorId?: string
  status?: number
}

// -------------------------------------------------------------
// 2. 博客标签管理 (/api/v1/admin/blog/tags)
// -------------------------------------------------------------
export interface BlogTagItem {
  id: string
  name: string
  sort: number
  enabled: boolean
  postCount?: number
}

export interface BlogTagSaveInput {
  id?: string | null
  name: string
  sort: number
  enabled: boolean
}

// -------------------------------------------------------------
// 3. 博客评论管理 (/api/v1/admin/blog/comments)
// -------------------------------------------------------------
export interface BlogCommentItem {
  id: string
  postId: string
  postTitle?: string
  parentId?: string | null
  replyUserId?: string | null
  replyUserName?: string
  userId: string
  userName: string
  userAvatar?: string
  content: string
  createdAt: string
  children?: BlogCommentItem[]
}


// 接口定义
export async function getAdminBlogPostsApi(params: BlogPostQueryRequest): Promise<PagedResult<BlogPostItem>> {
  return get<PagedResult<BlogPostItem>>('/admin/blog/posts', params as Record<string, unknown>)
}

export async function updateAdminBlogPostStatusApi(id: string, status: number): Promise<void> {
  return put<void>(`/admin/blog/posts/${id}/status`, { status })
}

export async function deleteAdminBlogPostApi(id: string): Promise<void> {
  return del<void>(`/admin/blog/posts/${id}`)
}

export async function getAdminBlogTagsApi(): Promise<BlogTagItem[]> {
  return get<BlogTagItem[]>('/admin/blog/tags')
}

export async function saveAdminBlogTagApi(data: BlogTagSaveInput): Promise<string> {
  return post<string>('/admin/blog/tags/save', data)
}

export async function deleteAdminBlogTagApi(id: string): Promise<void> {
  return del<void>(`/admin/blog/tags/${id}`)
}

export interface BlogCommentQueryRequest extends PagedRequest {
  postId?: string
}

export async function getAdminBlogCommentsApi(postId?: string): Promise<BlogCommentItem[]> {
  return get<BlogCommentItem[]>('/admin/blog/comments', postId ? { postId } : undefined)
}

export async function getAdminBlogCommentsPageApi(params?: BlogCommentQueryRequest): Promise<PagedResult<BlogCommentItem>> {
  return get<PagedResult<BlogCommentItem>>('/admin/blog/comments/page', params as Record<string, unknown>)
}

export async function deleteAdminBlogCommentApi(id: string): Promise<void> {
  return del<void>(`/admin/blog/comments/${id}`)
}
