import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

// -------------------------------------------------------------
// 1. 内容主体 Post (/api/v1/content/posts)
// -------------------------------------------------------------
export interface PostItem {
  id: string
  title: string
  summary?: string
  content?: string
  cover?: string
  type: 'blog' | 'forum'
  status: 'draft' | 'published' | 'closed'
  authorId: string
  authorName: string
  viewCount: number
  commentCount: number
  likeCount: number
  tags: string[]
  publishedAt?: string
  createdAt: string
}

export interface PostQueryRequest extends PagedRequest {
  keyword?: string
  type?: string
  status?: string
}

export interface PostSaveInput {
  id?: string | null
  title: string
  summary?: string
  content: string
  cover?: string
  type: 'blog' | 'forum'
  status: 'draft' | 'published' | 'closed'
  tags: string[]
}

// -------------------------------------------------------------
// 2. 标签 Tag (/api/v1/content/tags)
// -------------------------------------------------------------
export interface TagItem {
  id: string
  name: string
  color: string
  postCount: number
}

// -------------------------------------------------------------
// 3. 评论 Comment (/api/v1/content/comments)
// -------------------------------------------------------------
export interface CommentItem {
  id: string
  postId: string
  postTitle: string
  authorName: string
  authorAvatar?: string
  content: string
  status: 'normal' | 'hidden'
  createdAt: string
}


// 接口方法
export async function getPostsApi(params: PostQueryRequest): Promise<PagedResult<PostItem>> {
  return get<PagedResult<PostItem>>('/admin/blog/posts', params as Record<string, unknown>)
}

export async function savePostApi(data: PostSaveInput): Promise<string> {
  return post<string>('/admin/blog/posts/save', data)
}

export async function deletePostApi(id: string): Promise<void> {
  return del<void>(`/admin/blog/posts/${id}`)
}

export async function getTagsApi(): Promise<TagItem[]> {
  return get<TagItem[]>('/admin/blog/tags')
}

export async function saveTagApi(data: Partial<TagItem>): Promise<string> {
  return post<string>('/admin/blog/tags/save', data)
}

export async function deleteTagApi(id: string): Promise<void> {
  return del<void>(`/admin/blog/tags/${id}`)
}

export async function getCommentsApi(): Promise<CommentItem[]> {
  return get<CommentItem[]>('/admin/blog/comments')
}

export async function toggleCommentStatusApi(id: string, status: 'normal' | 'hidden'): Promise<void> {
  return post<void>(`/admin/blog/comments/${id}/status`, { status })
}

export async function deleteCommentApi(id: string): Promise<void> {
  return del<void>(`/admin/blog/comments/${id}`)
}
