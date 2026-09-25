import { get, post, put, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 1. 论坛版块管理 (/api/v1/admin/forum/boards)
// -------------------------------------------------------------
export interface ForumBoardItem {
  id: string
  name: string
  description?: string
  icon?: string
  sort: number
  enabled: boolean
  topicCount?: number
}

export interface ForumBoardSaveInput {
  id?: string | null
  name: string
  description?: string
  icon?: string
  sort: number
  enabled: boolean
}

// -------------------------------------------------------------
// 2. 论坛主题管理 (/api/v1/admin/forum/topics)
// -------------------------------------------------------------
export interface ForumTopicItem {
  id: string
  boardId: string
  boardName?: string
  authorId: string
  authorName?: string
  title: string
  content?: string
  status: number // 1: published(正常), 2: hidden(隐藏), 3: closed(已关闭)
  isTop: boolean
  lastReplyAt?: string
  createdAt: string
  viewCount: number
  replyCount: number
  likeCount: number
  favoriteCount: number
}

export interface ForumTopicQueryRequest extends PagedRequest {
  keyword?: string
  boardId?: string
  authorId?: string
  status?: number
}

export interface ForumTopicUpdateInput {
  status: number
  isTop: boolean
}

// -------------------------------------------------------------
// 3. 论坛回帖审核管理 (/api/v1/admin/forum/replies)
// -------------------------------------------------------------
export interface ForumReplyItem {
  id: string
  topicId: string
  topicTitle?: string
  parentId?: string | null
  replyUserId?: string | null
  replyUserName?: string
  userId: string
  userName: string
  content: string
  createdAt: string
}

// Mock 数据源
let mockBoards: ForumBoardItem[] = [
  { id: 'fb-1', name: '技术交流', description: 'C#、.NET、前端技术与架构讨论', icon: 'ChatLineRound', sort: 10, enabled: true, topicCount: 42 },
  { id: 'fb-2', name: '问答互助', description: '开发答疑、Bug 排查与最佳实践', icon: 'QuestionFilled', sort: 20, enabled: true, topicCount: 28 },
  { id: 'fb-3', name: '站务公告', description: '平台运维公告、版本发布说明', icon: 'Notification', sort: 30, enabled: true, topicCount: 8 }
]

let mockTopics: ForumTopicItem[] = [
  {
    id: 'ft-1',
    boardId: 'fb-1',
    boardName: '技术交流',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '系统管理员',
    title: '【讨论】大家在实际业务中更倾向原生 SQL 还是 ORM 表达式树？',
    content: '在现代高并发与业务敏捷迭代之间，团队的技术选型如何权衡？欢迎深入交流...',
    status: 1,
    isTop: true,
    lastReplyAt: '2026-09-25 12:00:00',
    createdAt: '2026-09-24 18:00:00',
    viewCount: 480,
    replyCount: 18,
    likeCount: 24,
    favoriteCount: 16
  },
  {
    id: 'ft-2',
    boardId: 'fb-2',
    boardName: '问答互助',
    authorId: '018f0000-0000-7000-8000-000000000002',
    authorName: '开发测试员',
    title: '关于 Vite 6 动态路由与 KeepAlive 缓存组件命名的常见踩坑点',
    content: '当路由配置的 component 与组件内部 name 不匹配时，缓存无法生效...',
    status: 1,
    isTop: false,
    lastReplyAt: '2026-09-25 09:30:00',
    createdAt: '2026-09-25 09:00:00',
    viewCount: 210,
    replyCount: 6,
    likeCount: 12,
    favoriteCount: 8
  }
]

let mockReplies: ForumReplyItem[] = [
  {
    id: 'fr-1',
    topicId: 'ft-1',
    topicTitle: '【讨论】大家在实际业务中更倾向原生 SQL 还是 ORM 表达式树？',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '开发测试员',
    content: '普通 CRUD 强烈推荐 SqlSugar 强类型语法，复杂多表统计可以手写高性能 SQL。',
    createdAt: '2026-09-25 11:30:00'
  }
]

// 接口方法
export async function getAdminForumBoardsApi(): Promise<ForumBoardItem[]> {
  if (isMock) {
    return Promise.resolve([...mockBoards])
  }
  return get<ForumBoardItem[]>('/admin/forum/boards')
}

export async function saveAdminForumBoardApi(data: ForumBoardSaveInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockBoards.findIndex(b => b.id === data.id)
      if (idx !== -1) {
        mockBoards[idx] = { ...mockBoards[idx], ...data, id: mockBoards[idx].id }
        return Promise.resolve(data.id)
      }
    }
    const newId = `fb-${Date.now()}`
    mockBoards.push({
      id: newId,
      name: data.name,
      description: data.description,
      icon: data.icon,
      sort: data.sort,
      enabled: data.enabled,
      topicCount: 0
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/forum/boards/save', data)
}

export async function deleteAdminForumBoardApi(id: string): Promise<void> {
  if (isMock) {
    mockBoards = mockBoards.filter(b => b.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/boards/${id}`)
}

export async function getAdminForumTopicsApi(params: ForumTopicQueryRequest): Promise<PagedResult<ForumTopicItem>> {
  if (isMock) {
    let list = [...mockTopics]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(t => t.title.toLowerCase().includes(kw))
    }
    if (params.boardId) {
      list = list.filter(t => t.boardId === params.boardId)
    }
    if (params.status !== undefined && params.status !== null) {
      list = list.filter(t => t.status === Number(params.status))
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
  return get<PagedResult<ForumTopicItem>>('/admin/forum/topics', params as Record<string, unknown>)
}

export async function updateAdminForumTopicApi(id: string, data: ForumTopicUpdateInput): Promise<void> {
  if (isMock) {
    const item = mockTopics.find(t => t.id === id)
    if (item) {
      item.status = data.status
      item.isTop = data.isTop
    }
    return Promise.resolve()
  }
  return put<void>(`/admin/forum/topics/${id}`, data)
}

export async function deleteAdminForumTopicApi(id: string): Promise<void> {
  if (isMock) {
    mockTopics = mockTopics.filter(t => t.id !== id)
    mockReplies = mockReplies.filter(r => r.topicId !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/topics/${id}`)
}

export async function getAdminForumRepliesApi(topicId?: string): Promise<ForumReplyItem[]> {
  if (isMock) {
    if (topicId) {
      return Promise.resolve(mockReplies.filter(r => r.topicId === topicId))
    }
    return Promise.resolve([...mockReplies])
  }
  return get<ForumReplyItem[]>(`/admin/forum/replies${topicId ? `?topicId=${topicId}` : ''}`)
}

export async function deleteAdminForumReplyApi(id: string): Promise<void> {
  if (isMock) {
    mockReplies = mockReplies.filter(r => r.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/replies/${id}`)
}
