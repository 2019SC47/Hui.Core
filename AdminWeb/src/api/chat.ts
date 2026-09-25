import { get, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

// -------------------------------------------------------------
// 1. 会话模型 (/api/v1/admin/chat/sessions)
// -------------------------------------------------------------
export interface AdminChatSessionItem {
  id: string
  name: string
  description?: string | null
  avatar?: string
  type: 'private' | 'group' | 'room'
  isPublic?: boolean
  bizType?: string | null
  bizId?: string | null
  memberCount: number
  messageCount: number
  lastMessageContent?: string
  lastMessageAt?: string
  createdAt: string
}

export interface AdminChatSessionQuery extends PagedRequest {
  keyword?: string
  type?: string
}

// -------------------------------------------------------------
// 2. 会话消息模型 (/api/v1/admin/chat/messages)
// -------------------------------------------------------------
export interface AdminChatMessageItem {
  id: string
  sessionId: string
  sessionName?: string
  senderId: string
  senderName: string
  senderAvatar?: string
  messageType: 'text' | 'image' | 'file' | 'system'
  content: string
  fileUrl?: string
  createdAt: string
}

export interface AdminChatMessageQuery extends PagedRequest {
  sessionId?: string
  keyword?: string
}

// Mock 数据源
let mockSessions: AdminChatSessionItem[] = [
  {
    id: 'cs-1',
    name: '公共技术大厅',
    description: '全平台技术讨论与即时互动公共大厅',
    avatar: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=120&q=80',
    type: 'room',
    isPublic: true,
    bizType: 'forum_board',
    bizId: '018f0000-0000-7000-8000-000000000010',
    memberCount: 68,
    messageCount: 540,
    lastMessageContent: '欢迎新同学加入 PEMS 技术大厦！',
    lastMessageAt: '2026-09-25 14:50:00',
    createdAt: '2026-09-24 09:00:00'
  },
  {
    id: 'cs-2',
    name: '单仓库核心攻坚组',
    description: '内部敏捷交付专组',
    avatar: 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=120&q=80',
    type: 'group',
    isPublic: false,
    bizType: null,
    bizId: null,
    memberCount: 8,
    messageCount: 162,
    lastMessageContent: 'SignalR 连接已打通，大家拉最新代码联调。',
    lastMessageAt: '2026-09-25 14:30:00',
    createdAt: '2026-09-25 10:00:00'
  },
  {
    id: 'cs-3',
    name: '系统管理员 与 开发测试员',
    description: null,
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
    type: 'private',
    isPublic: false,
    bizType: null,
    bizId: null,
    memberCount: 2,
    messageCount: 42,
    lastMessageContent: '好的，稍后我把文档补全。',
    lastMessageAt: '2026-09-25 14:10:00',
    createdAt: '2026-09-24 10:00:00'
  }
]

let mockMessages: AdminChatMessageItem[] = [
  {
    id: 'cm-1',
    sessionId: 'cs-1',
    sessionName: '公共技术大厅',
    senderId: '018f0000-0000-7000-8000-000000000001',
    senderName: '系统管理员',
    senderAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&q=80',
    messageType: 'text',
    content: '欢迎新同学加入 PEMS 技术大厦！',
    createdAt: '2026-09-25 14:50:00'
  },
  {
    id: 'cm-2',
    sessionId: 'cs-2',
    sessionName: '单仓库核心攻坚组',
    senderId: '018f0000-0000-7000-8000-000000000002',
    senderName: '开发测试员',
    senderAvatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120&q=80',
    messageType: 'text',
    content: 'SignalR 连接已打通，大家拉最新代码联调。',
    createdAt: '2026-09-25 14:30:00'
  }
]

// 接口方法
export async function getAdminChatSessionsApi(params: AdminChatSessionQuery): Promise<PagedResult<AdminChatSessionItem>> {
  if (isMock) {
    let list = [...mockSessions]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(s => s.name.toLowerCase().includes(kw))
    }
    if (params.type) {
      list = list.filter(s => s.type === params.type)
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
  return get<PagedResult<AdminChatSessionItem>>('/admin/chat/sessions', params as Record<string, unknown>)
}

export async function deleteAdminChatSessionApi(id: string): Promise<void> {
  if (isMock) {
    mockSessions = mockSessions.filter(s => s.id !== id)
    mockMessages = mockMessages.filter(m => m.sessionId !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/chat/sessions/${id}`)
}

export async function getAdminChatMessagesApi(params: AdminChatMessageQuery): Promise<PagedResult<AdminChatMessageItem>> {
  if (isMock) {
    let list = [...mockMessages]
    if (params.sessionId) {
      list = list.filter(m => m.sessionId === params.sessionId)
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(m => m.content.toLowerCase().includes(kw) || m.senderName.toLowerCase().includes(kw))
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
  return get<PagedResult<AdminChatMessageItem>>('/admin/chat/messages', params as Record<string, unknown>)
}

export async function deleteAdminChatMessageApi(id: string): Promise<void> {
  if (isMock) {
    mockMessages = mockMessages.filter(m => m.id !== id)
    return Promise.resolve()
  }
  return del<void>(`/admin/chat/messages/${id}`)
}
