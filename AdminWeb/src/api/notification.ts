import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface SendNotificationInput {
  userId?: string | null
  title: string
  content?: string | null
}

export interface AdminNotificationItem {
  id: string
  userId?: string | null
  userName: string
  isBroadcast: boolean
  title: string
  content?: string | null
  isRead: boolean
  readAt?: string | null
  createdAt: string
}

export interface AdminNotificationQuery {
  userId?: string
  keyword?: string
  from?: string
  to?: string
  pageIndex?: number
  pageSize?: number
}

/**
 * 发送系统通知：userId 为空时向全体启用用户广播，返回实际接收人数。
 */
export async function sendSystemNotificationApi(data: SendNotificationInput): Promise<number> {
  return post<number>('/admin/system/notifications', data)
}

/**
 * 查询系统通知记录。广播只返回一条主体记录，不按接收人展开。
 */
export async function getAdminNotificationsApi(params: AdminNotificationQuery): Promise<PagedResult<AdminNotificationItem>> {
  return get<PagedResult<AdminNotificationItem>>('/admin/system/notifications', params as Record<string, unknown>)
}
