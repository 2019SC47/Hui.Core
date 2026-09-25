import { get, post, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

// Mock 数据源
let mockPosts: PostItem[] = [
  {
    id: 'p-1',
    title: '.NET 10 + ABP 10.6 架构演进实践分享',
    summary: '深度解析 PEMS 统一单仓库核心技术选型、SqlSugar ORM 整合与多端接口架构设计。',
    content: '在现代企业级应用架构中，兼顾多端复用与高性能是一项重要课题...',
    cover: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=300&q=80',
    type: 'blog',
    status: 'published',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    viewCount: 1580,
    commentCount: 24,
    likeCount: 88,
    tags: ['.NET 10', '架构设计', '后端'],
    publishedAt: '2026-09-25 10:00:00',
    createdAt: '2026-09-25 09:30:00'
  },
  {
    id: 'p-2',
    title: 'Vue 3.5 + Vite 6 极致中后台工程体验',
    summary: '管理后台高信息密度排版、动态多系统菜单分层以及双 Token 无感刷新机制实战。',
    content: '通过轻量化架构减少不必要的抽象层，提升开发与打包编译效率...',
    cover: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=300&q=80',
    type: 'blog',
    status: 'published',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    viewCount: 920,
    commentCount: 12,
    likeCount: 46,
    tags: ['Vue 3', 'TypeScript', '前端'],
    publishedAt: '2026-09-25 11:30:00',
    createdAt: '2026-09-25 11:00:00'
  },
  {
    id: 'p-3',
    title: '【讨论】大家在实际业务中更倾向原生 SQL 还是 ORM 表达式？',
    summary: '针对大批量查询、条件组合与代码长期可维护性展开讨论。',
    content: '我们系统采用 SqlSugar 为主，EF Core 为补充，欢迎大家分享各自场景心得。',
    type: 'forum',
    status: 'published',
    authorId: '018f0000-0000-7000-8000-000000000002',
    authorName: '普通技术人员',
    viewCount: 430,
    commentCount: 18,
    likeCount: 15,
    tags: ['技术交流', '数据库'],
    publishedAt: '2026-09-24 18:00:00',
    createdAt: '2026-09-24 17:50:00'
  }
]

let mockTags: TagItem[] = [
  { id: 't-1', name: '.NET 10', color: '#6366f1', postCount: 12 },
  { id: 't-2', name: 'Vue 3', color: '#10b981', postCount: 8 },
  { id: 't-3', name: 'TypeScript', color: '#3b82f6', postCount: 15 },
  { id: 't-4', name: '架构设计', color: '#f59e0b', postCount: 6 },
  { id: 't-5', name: '数据库', color: '#ec4899', postCount: 9 }
]

let mockComments: CommentItem[] = [
  {
    id: 'c-1',
    postId: 'p-1',
    postTitle: '.NET 10 + ABP 10.6 架构演进实践分享',
    authorName: '开发测试员',
    content: '文章讲解得很透彻，特别是双 Token 刷新重试机制，对我们排查竞态非常有启发！',
    status: 'normal',
    createdAt: '2026-09-25 10:20:00'
  },
  {
    id: 'c-2',
    postId: 'p-1',
    postTitle: '.NET 10 + ABP 10.6 架构演进实践分享',
    authorName: '某访客',
    content: '期待后续关于 Quartz 和 SignalR 实时长连接的实战章节！',
    status: 'normal',
    createdAt: '2026-09-25 10:45:00'
  }
]

// 接口方法
export async function getPostsApi(params: PostQueryRequest): Promise<PagedResult<PostItem>> {
  if (isMock) {
    let list = [...mockPosts]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(p => p.title.toLowerCase().includes(kw) || p.summary?.toLowerCase().includes(kw))
    }
    if (params.type) {
      list = list.filter(p => p.type === params.type)
    }
    if (params.status) {
      list = list.filter(p => p.status === params.status)
    }
    return Promise.resolve({
      totalCount: list.length,
      pageIndex: params.pageIndex || 1,
      pageSize: params.pageSize || 20,
      items: list
    })
  }
  return get<PagedResult<PostItem>>('/admin/blog/posts', params as Record<string, unknown>)
}

export async function savePostApi(data: PostSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockPosts.findIndex(p => p.id === data.id)
      if (idx !== -1) {
        mockPosts[idx] = { ...mockPosts[idx], ...data } as PostItem
        return Promise.resolve(data.id)
      }
    }
    const newId = `p-${Date.now()}`
    mockPosts.unshift({
      ...data,
      id: newId,
      authorId: '018f0000-0000-7000-8000-000000000001',
      authorName: '系统管理员',
      viewCount: 0,
      commentCount: 0,
      likeCount: 0,
      publishedAt: data.status === 'published' ? new Date().toISOString() : undefined,
      createdAt: new Date().toISOString()
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/blog/posts/save', data)
}

export async function deletePostApi(id: string): Promise<void> {
  if (isMock) {
    mockPosts = mockPosts.filter(p => p.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/blog/posts/${id}`)
}

export async function getTagsApi(): Promise<TagItem[]> {
  if (isMock) {
    return Promise.resolve([...mockTags])
  }
  return get<TagItem[]>('/admin/blog/tags')
}

export async function saveTagApi(data: Partial<TagItem>): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockTags.findIndex(t => t.id === data.id)
      if (idx !== -1) {
        mockTags[idx] = { ...mockTags[idx], ...data } as TagItem
        return Promise.resolve(data.id)
      }
    }
    const newId = `t-${Date.now()}`
    mockTags.push({ id: newId, name: data.name || '', color: data.color || '#3b82f6', postCount: 0 })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/blog/tags/save', data)
}

export async function deleteTagApi(id: string): Promise<void> {
  if (isMock) {
    mockTags = mockTags.filter(t => t.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/blog/tags/${id}`)
}

export async function getCommentsApi(): Promise<CommentItem[]> {
  if (isMock) {
    return Promise.resolve([...mockComments])
  }
  return get<CommentItem[]>('/admin/blog/comments')
}

export async function toggleCommentStatusApi(id: string, status: 'normal' | 'hidden'): Promise<void> {
  if (isMock) {
    const item = mockComments.find(c => c.id === id)
    if (item) item.status = status
    return Promise.resolve()
  }
  return post<void>(`/admin/blog/comments/${id}/status`, { status })
}

export async function deleteCommentApi(id: string): Promise<void> {
  if (isMock) {
    mockComments = mockComments.filter(c => c.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/blog/comments/${id}`)
}
