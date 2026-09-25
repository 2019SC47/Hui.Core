import { get, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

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

// Mock 数据源
let mockSpacePosts: SpacePostItem[] = [
  {
    id: 'sp-1',
    userId: '018f0000-0000-7000-8000-000000000001',
    userName: '系统管理员',
    userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
    content: '今天推进 PEMS 统一单仓库 Space 空间动态模块与 AdminWeb 管理端落地，多端复用架构越来越清晰了！',
    visibility: 0,
    images: [
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=400&q=80',
      'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400&q=80'
    ],
    likeCount: 32,
    commentCount: 4,
    createdAt: '2026-09-25 14:00:00'
  },
  {
    id: 'sp-2',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '开发测试员',
    userAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120&q=80',
    content: '随手记录一下今天下午的架构讨论备忘（个人私密草稿）。',
    visibility: 1,
    images: [],
    likeCount: 0,
    commentCount: 0,
    createdAt: '2026-09-25 13:45:00'
  }
]

let mockSpaceComments: SpaceCommentItem[] = [
  {
    id: 'sc-1',
    postId: 'sp-1',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '开发测试员',
    content: '管理端九宫格多图预览体验很棒！',
    createdAt: '2026-09-25 14:05:00'
  }
]

// 接口方法
export async function getAdminSpacePostsApi(params: SpacePostQueryRequest): Promise<PagedResult<SpacePostItem>> {
  if (isMock) {
    let list = [...mockSpacePosts]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(p => p.content.toLowerCase().includes(kw))
    }
    if (params.userId) {
      list = list.filter(p => p.userId === params.userId)
    }
    if (params.visibility !== undefined && params.visibility !== null) {
      list = list.filter(p => p.visibility === Number(params.visibility))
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
  return get<PagedResult<SpacePostItem>>('/admin/space/posts', params as Record<string, unknown>)
}

export async function deleteAdminSpacePostApi(id: string): Promise<void> {
  if (isMock) {
    mockSpacePosts = mockSpacePosts.filter(p => p.id !== id)
    mockSpaceComments = mockSpaceComments.filter(c => c.postId !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/space/posts/${id}`)
}

export async function getAdminSpaceCommentsApi(postId?: string): Promise<SpaceCommentItem[]> {
  if (isMock) {
    if (postId) {
      return Promise.resolve(mockSpaceComments.filter(c => c.postId === postId))
    }
    return Promise.resolve([...mockSpaceComments])
  }
  return get<SpaceCommentItem[]>(`/admin/space/comments${postId ? `?postId=${postId}` : ''}`)
}

export async function deleteAdminSpaceCommentApi(id: string): Promise<void> {
  if (isMock) {
    mockSpaceComments = mockSpaceComments.filter(c => c.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/space/comments/${id}`)
}
