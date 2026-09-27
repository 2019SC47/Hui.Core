import { get, del } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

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


// 接口方法
export async function getAdminChatSessionsApi(params: AdminChatSessionQuery): Promise<PagedResult<AdminChatSessionItem>> {
  return get<PagedResult<AdminChatSessionItem>>('/admin/chat/sessions', params as Record<string, unknown>)
}

export async function deleteAdminChatSessionApi(id: string): Promise<void> {
  return del<void>(`/admin/chat/sessions/${id}`)
}

export async function getAdminChatMessagesApi(params: AdminChatMessageQuery): Promise<PagedResult<AdminChatMessageItem>> {
  return get<PagedResult<AdminChatMessageItem>>('/admin/chat/messages', params as Record<string, unknown>)
}

export async function deleteAdminChatMessageApi(id: string): Promise<void> {
  return del<void>(`/admin/chat/messages/${id}`)
}
