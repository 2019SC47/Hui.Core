import { get, post, put, del } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 1. 版块模型
// -------------------------------------------------------------
export interface ForumBoardItem {
  id: string
  parentId?: string | null
  code: string
  name: string
  description?: string | null
  icon?: string | null
  sort: number
  enabled: boolean
  children?: ForumBoardItem[]
}

export interface SaveForumBoardInput {
  id?: string | null
  parentId?: string | null
  code: string
  name: string
  description?: string | null
  icon?: string | null
  sort: number
  enabled: boolean
}

// -------------------------------------------------------------
// 2. 版主模型
// -------------------------------------------------------------
export interface ForumBoardManagerItem {
  boardId: string
  userId: string
  account: string
  nickname?: string | null
  createdAt: string
}

export interface SaveForumBoardManagerInput {
  boardId: string
  userId: string
}

// -------------------------------------------------------------
// 3. 帖子主题模型
// -------------------------------------------------------------
export interface ForumTopicItem {
  id: string
  boardId: string
  boardName?: string
  authorId: string
  authorName: string
  title: string
  status: number // 0: 正常, 1: 锁定不可回复, 2: 审核中, 9: 软删除
  isTop: boolean
  isEssence: boolean
  viewCount: number
  replyCount: number
  likeCount: number
  favoriteCount: number
  lastReplyAt?: string | null
  createdAt: string
}

export interface ForumTopicQueryRequest extends PagedRequest {
  boardId?: string
  authorId?: string
  status?: number
  keyword?: string
}

export interface ChangeForumTopicInput {
  status: number
  isTop: boolean
  isEssence: boolean
}

// -------------------------------------------------------------
// 4. 回帖模型
// -------------------------------------------------------------
export interface ForumReplyItem {
  id: string
  topicId: string
  userId: string
  userName?: string
  parentId?: string | null
  replyUserId?: string | null
  content: string
  createdAt: string
}

export interface ForumReplyQueryRequest extends PagedRequest {
  topicId?: string
}

// ====================== MOCK 桩数据 ======================
let mockBoards: ForumBoardItem[] = [
  {
    id: 'f-bd-1',
    parentId: null,
    code: 'GENERAL',
    name: '综合茶水间',
    description: '日常畅聊、ACG杂谈、生活分享与趣事互动专区',
    icon: 'CoffeeCup',
    sort: 1,
    enabled: true
  },
  {
    id: 'f-bd-2',
    parentId: null,
    code: 'TECH',
    name: '技术研讨工坊',
    description: '.NET 10、ABP Framework、微服务与前端现代化工程架构探讨',
    icon: 'Monitor',
    sort: 2,
    enabled: true
  },
  {
    id: 'f-bd-3',
    parentId: null,
    code: 'GAME',
    name: '游戏前沿评测',
    description: '主机端游评测、Steam特惠、独立游戏开发与MOD分享',
    icon: 'SwitchButton',
    sort: 3,
    enabled: true
  },
  {
    id: 'f-bd-4',
    parentId: null,
    code: 'FEEDBACK',
    name: '产品建议与反馈',
    description: '平台功能建议、体验吐槽与缺陷快速报障通道',
    icon: 'ChatDotRound',
    sort: 4,
    enabled: true
  }
]

let mockManagers: ForumBoardManagerItem[] = [
  {
    boardId: 'f-bd-1',
    userId: '018f0000-0000-7000-8000-000000000001',
    account: 'admin',
    nickname: '超级管理员',
    createdAt: '2026-09-01 10:00:00'
  },
  {
    boardId: 'f-bd-2',
    userId: '018f0000-0000-7000-8000-000000000002',
    account: 'developer',
    nickname: '架构师林克',
    createdAt: '2026-09-10 14:30:00'
  }
]

let mockTopics: ForumTopicItem[] = [
  {
    id: 'f-top-1',
    boardId: 'f-bd-1',
    boardName: '综合茶水间',
    authorId: '018f0000-0000-7000-8000-000000000001',
    authorName: '超级管理员',
    title: '【社区规范】Aster 统一平台论坛发帖与发言基本公约 (2026修订版)',
    status: 0,
    isTop: true,
    isEssence: true,
    viewCount: 3820,
    replyCount: 46,
    likeCount: 289,
    favoriteCount: 112,
    lastReplyAt: '2026-09-26 12:30:00',
    createdAt: '2026-09-01 08:00:00'
  },
  {
    id: 'f-top-2',
    boardId: 'f-bd-2',
    boardName: '技术研讨工坊',
    authorId: '018f0000-0000-7000-8000-000000000002',
    authorName: '架构师林克',
    title: '深度解析 .NET 10 + ABP 10.6.1 在单仓库高吞吐场景下的连接池调优实践',
    status: 0,
    isTop: true,
    isEssence: true,
    viewCount: 1540,
    replyCount: 28,
    likeCount: 198,
    favoriteCount: 88,
    lastReplyAt: '2026-09-26 14:15:00',
    createdAt: '2026-09-20 16:20:00'
  },
  {
    id: 'f-top-3',
    boardId: 'f-bd-3',
    boardName: '游戏前沿评测',
    authorId: '018f0000-0000-7000-8000-000000000003',
    authorName: '星际旅者',
    title: '《Aster: 虚空之裔》封闭内测全流程上手评测与操作手感分析',
    status: 0,
    isTop: false,
    isEssence: true,
    viewCount: 890,
    replyCount: 14,
    likeCount: 76,
    favoriteCount: 32,
    lastReplyAt: '2026-09-25 18:40:00',
    createdAt: '2026-09-24 10:10:00'
  },
  {
    id: 'f-top-4',
    boardId: 'f-bd-1',
    boardName: '综合茶水间',
    authorId: '018f0000-0000-7000-8000-000000000004',
    authorName: '违规小号01',
    title: '引流加微信免费领礼包【已被系统锁定】',
    status: 1, // 锁定
    isTop: false,
    isEssence: false,
    viewCount: 120,
    replyCount: 2,
    likeCount: 0,
    favoriteCount: 0,
    lastReplyAt: '2026-09-26 09:00:00',
    createdAt: '2026-09-26 08:50:00'
  }
]

let mockReplies: ForumReplyItem[] = [
  {
    id: 'f-rep-1',
    topicId: 'f-top-1',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '架构师林克',
    content: '支持社区规范，营造良好技术与交流氛围！',
    createdAt: '2026-09-01 09:12:00'
  },
  {
    id: 'f-rep-2',
    topicId: 'f-top-1',
    userId: '018f0000-0000-7000-8000-000000000003',
    userName: '星际旅者',
    content: '收到，会严格遵守版规发帖。',
    createdAt: '2026-09-01 10:30:00'
  },
  {
    id: 'f-rep-3',
    topicId: 'f-top-4',
    userId: '018f0000-0000-7000-8000-000000000004',
    userName: '违规小号01',
    content: '扫码加QQ群获取外挂资源',
    createdAt: '2026-09-26 08:52:00'
  }
]

// ====================== 接口服务层 ======================

// 1. 版块
export function getForumBoardsApi(): Promise<ForumBoardItem[]> {
  if (isMock) {
    return Promise.resolve([...mockBoards])
  }
  return get<ForumBoardItem[]>('/admin/forum/boards')
}

export function saveForumBoardApi(data: SaveForumBoardInput): Promise<string> {
  if (isMock) {
    if (data.id) {
      const idx = mockBoards.findIndex(b => b.id === data.id)
      if (idx !== -1) {
        mockBoards[idx] = {
          ...mockBoards[idx],
          ...data,
          id: data.id
        }
        return Promise.resolve(data.id)
      }
    }
    const newId = `f-bd-${Date.now().toString().slice(-4)}`
    mockBoards.push({
      ...data,
      id: newId
    })
    return Promise.resolve(newId)
  }
  return post<string>('/admin/forum/boards/save', data)
}

export function deleteForumBoardApi(id: string): Promise<void> {
  if (isMock) {
    mockBoards = mockBoards.filter(b => b.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/boards/${id}`)
}

// 2. 版主
export function getForumBoardManagersApi(boardId?: string): Promise<ForumBoardManagerItem[]> {
  if (isMock) {
    if (boardId) {
      return Promise.resolve(mockManagers.filter(m => m.boardId === boardId))
    }
    return Promise.resolve([...mockManagers])
  }
  return get<ForumBoardManagerItem[]>('/admin/forum/board-managers', { boardId })
}

export function saveForumBoardManagerApi(data: SaveForumBoardManagerInput): Promise<void> {
  if (isMock) {
    const exists = mockManagers.some(m => m.boardId === data.boardId && m.userId === data.userId)
    if (!exists) {
      mockManagers.push({
        boardId: data.boardId,
        userId: data.userId,
        account: `user_${data.userId.slice(0, 6)}`,
        nickname: `版主用户`,
        createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19)
      })
    }
    return Promise.resolve()
  }
  return post<void>('/admin/forum/board-managers', data)
}

export function deleteForumBoardManagerApi(boardId: string, userId: string): Promise<void> {
  if (isMock) {
    mockManagers = mockManagers.filter(m => !(m.boardId === boardId && m.userId === userId))
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/board-managers/${boardId}/${userId}`)
}

// 3. 帖子主题
export function getForumTopicsApi(params: ForumTopicQueryRequest): Promise<PagedResult<ForumTopicItem>> {
  if (isMock) {
    let list = [...mockTopics]
    if (params.boardId) {
      list = list.filter(t => t.boardId === params.boardId)
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(t => t.title.toLowerCase().includes(kw) || t.authorName.toLowerCase().includes(kw))
    }
    if (params.status !== undefined && params.status !== null) {
      list = list.filter(t => t.status === params.status)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<ForumTopicItem>>('/admin/forum/topics', params as Record<string, unknown>)
}

export function changeForumTopicApi(id: string, data: ChangeForumTopicInput): Promise<void> {
  if (isMock) {
    const idx = mockTopics.findIndex(t => t.id === id)
    if (idx !== -1) {
      mockTopics[idx] = {
        ...mockTopics[idx],
        ...data
      }
    }
    return Promise.resolve()
  }
  return put<void>(`/admin/forum/topics/${id}`, data)
}

export function deleteForumTopicApi(id: string): Promise<void> {
  if (isMock) {
    mockTopics = mockTopics.filter(t => t.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/topics/${id}`)
}

// 4. 回帖楼层
export function getForumRepliesPageApi(params: ForumReplyQueryRequest): Promise<PagedResult<ForumReplyItem>> {
  if (isMock) {
    let list = [...mockReplies]
    if (params.topicId) {
      list = list.filter(r => r.topicId === params.topicId)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<ForumReplyItem>>('/admin/forum/replies/page', params as Record<string, unknown>)
}

export function deleteForumReplyApi(id: string): Promise<void> {
  if (isMock) {
    mockReplies = mockReplies.filter(r => r.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/forum/replies/${id}`)
}
