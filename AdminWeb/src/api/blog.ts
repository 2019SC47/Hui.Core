import { get, post, put, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

// Mock 数据源
let mockBlogPosts: BlogPostItem[] = [
  {
    id: 'bp-1',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    title: '.NET 10 + ABP 10.6 架构演进与单仓库治理实践',
    summary: '深度解析 PEMS 统一单仓库核心技术选型、SqlSugar 整合与多端接口架构设计。',
    cover: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=300&q=80',
    status: 1,
    publishedAt: '2026-09-25 10:00:00',
    createdAt: '2026-09-25 09:30:00',
    viewCount: 1680,
    commentCount: 24,
    likeCount: 88,
    favoriteCount: 42,
    tags: ['.NET 10', '架构设计', '后端']
  },
  {
    id: 'bp-2',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    title: 'Vue 3.5 + Vite 6 极致中后台工程体验与双 Token 刷新',
    summary: '管理后台高信息密度排版、动态多系统菜单分层以及双 Token 无感刷新机制实战。',
    cover: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=300&q=80',
    status: 1,
    publishedAt: '2026-09-25 11:30:00',
    createdAt: '2026-09-25 11:00:00',
    viewCount: 960,
    commentCount: 12,
    likeCount: 52,
    favoriteCount: 30,
    tags: ['Vue 3', 'TypeScript', '前端']
  },
  {
    id: 'bp-3',
    authorId: '018f0000-0000-7000-8000-000000000002',
    authorName: '普通技术人员',
    title: 'PostgreSQL JSONB 与 SqlSugar 表达式树高效融合初探',
    summary: '探索混合数据结构在实际业务审计日志和扩展属性场景下的性能基准测试。',
    cover: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=300&q=80',
    status: 0,
    createdAt: '2026-09-24 16:00:00',
    viewCount: 120,
    commentCount: 0,
    likeCount: 6,
    favoriteCount: 2,
    tags: ['PostgreSQL', '数据库']
  }
]

let mockBlogTags: BlogTagItem[] = [
  { id: 'bt-1', name: '.NET 10', sort: 10, enabled: true, postCount: 18 },
  { id: 'bt-2', name: 'Vue 3', sort: 20, enabled: true, postCount: 14 },
  { id: 'bt-3', name: 'TypeScript', sort: 30, enabled: true, postCount: 16 },
  { id: 'bt-4', name: '架构设计', sort: 40, enabled: true, postCount: 9 },
  { id: 'bt-5', name: 'PostgreSQL', sort: 50, enabled: true, postCount: 8 }
]

let mockBlogComments: BlogCommentItem[] = [
  {
    id: 'bc-1',
    postId: 'bp-1',
    postTitle: '.NET 10 + ABP 10.6 架构演进与单仓库治理实践',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '开发测试员',
    content: '文章讲解得很透彻，特别是双 Token 刷新重试机制，对排查并发竞态很有帮助！',
    createdAt: '2026-09-25 10:20:00'
  },
  {
    id: 'bc-2',
    postId: 'bp-1',
    postTitle: '.NET 10 + ABP 10.6 架构演进与单仓库治理实践',
    userId: '018f0000-0000-7000-8000-000000000001',
    userName: '访客张工',
    content: '请教下在多租户或者高并发大事务下，该方案如何保障性能？',
    createdAt: '2026-09-25 10:45:00'
  }
]

// 接口定义
export async function getAdminBlogPostsApi(params: BlogPostQueryRequest): Promise<PagedResult<BlogPostItem>> {
  if (isMock) {
    let list = [...mockBlogPosts]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(p => p.title.toLowerCase().includes(kw) || p.summary?.toLowerCase().includes(kw))
    }
    if (params.authorId) {
      list = list.filter(p => p.authorId === params.authorId)
    }
    if (params.status !== undefined && params.status !== null) {
      list = list.filter(p => p.status === Number(params.status))
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      pageIndex,
      pageSize,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<BlogPostItem>>('/admin/blog/posts', params as Record<string, unknown>)
}

export async function updateAdminBlogPostStatusApi(id: string, status: number): Promise<void> {
  if (isMock) {
    const item = mockBlogPosts.find(p => p.id === id)
    if (item) {
      item.status = status
      if (status === 1 && !item.publishedAt) {
        item.publishedAt = new Date().toISOString()
      }
    }
    return Promise.resolve()
  }
  return put<void>(`/admin/blog/posts/${id}/status`, { status })
}

export async function deleteAdminBlogPostApi(id: string): Promise<void> {
  if (isMock) {
    mockBlogPosts = mockBlogPosts.filter(p => p.id !== id)
    mockBlogComments = mockBlogComments.filter(c => c.postId !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/blog/posts/${id}`)
}

export async function getAdminBlogTagsApi(): Promise<BlogTagItem[]> {
  if (isMock) {
    return Promise.resolve([...mockBlogTags])
  }
  return get<BlogTagItem[]>('/admin/blog/tags')
}

export async function saveAdminBlogTagApi(data: BlogTagSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockBlogTags.findIndex(t => t.id === data.id)
      if (idx !== -1) {
        mockBlogTags[idx] = { ...mockBlogTags[idx], ...data, id: mockBlogTags[idx].id }
        return Promise.resolve(data.id)
      }
    }
    const newId = `bt-${Date.now()}`
    mockBlogTags.push({ name: data.name, sort: data.sort, enabled: data.enabled, id: newId, postCount: 0 })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/blog/tags/save', data)
}

export async function deleteAdminBlogTagApi(id: string): Promise<void> {
  if (isMock) {
    const tag = mockBlogTags.find(t => t.id === id)
    if (tag && tag.postCount && tag.postCount > 0) {
      return Promise.reject(new Error('该标签下仍存在关联博客文章，无法删除'))
    }
    mockBlogTags = mockBlogTags.filter(t => t.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/blog/tags/${id}`)
}

export async function getAdminBlogCommentsApi(postId?: string): Promise<BlogCommentItem[]> {
  if (isMock) {
    if (postId) {
      return Promise.resolve(mockBlogComments.filter(c => c.postId === postId))
    }
    return Promise.resolve([...mockBlogComments])
  }
  return get<BlogCommentItem[]>(`/admin/blog/comments${postId ? `?postId=${postId}` : ''}`)
}

export async function deleteAdminBlogCommentApi(id: string): Promise<void> {
  if (isMock) {
    mockBlogComments = mockBlogComments.filter(c => c.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/blog/comments/${id}`)
}
