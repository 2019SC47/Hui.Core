import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

export interface SendNotificationInput {
  userId?: string | null
  title: string
  content?: string | null
}

export interface AdminNotificationItem {
  id: string
  userId: string
  userName: string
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

let mockNotifications: AdminNotificationItem[] = [
  {
    id: 'n-1',
    userId: '018f0000-0000-7000-8000-000000000001',
    userName: '系统管理员',
    title: '系统例行升级维护公告',
    content: 'PEMS 核心中后台将于今晚 23:00 进行停机维护，预计耗时 15 分钟，请提前保存工作内容。',
    isRead: true,
    readAt: '2026-09-26 09:30:00',
    createdAt: '2026-09-26 09:00:00'
  },
  {
    id: 'n-2',
    userId: '018f0000-0000-7000-8000-000000000002',
    userName: '普通技术人员',
    title: '工作流审批待办提醒',
    content: '您有一条待审批单据：研发中心设备采购申请，请尽快登录系统处理。',
    isRead: false,
    readAt: null,
    createdAt: '2026-09-26 11:20:00'
  }
]

/**
 * 发送系统通知：userId 为空时向全体启用用户广播，返回实际接收人数。
 */
export async function sendSystemNotificationApi(data: SendNotificationInput): Promise<number> {
  if (isMock) {
    mockNotifications.unshift({
      id: `n-${Date.now()}`,
      userId: data.userId || '018f0000-0000-7000-8000-000000000002',
      userName: data.userId ? '指定用户' : '全体广播',
      title: data.title,
      content: data.content,
      isRead: false,
      readAt: null,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19)
    })
    return Promise.resolve(data.userId ? 1 : 128)
  }
  return post<number>('/admin/system/notifications', data)
}

/**
 * 查询系统通知接收流水记录
 */
export async function getAdminNotificationsApi(params: AdminNotificationQuery): Promise<PagedResult<AdminNotificationItem>> {
  if (isMock) {
    let list = [...mockNotifications]
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(n => n.title.toLowerCase().includes(kw) || (n.content && n.content.toLowerCase().includes(kw)))
    }
    if (params.userId) {
      list = list.filter(n => n.userId === params.userId)
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      items: list.slice(start, start + pageSize)
    })
  }
  return get<PagedResult<AdminNotificationItem>>('/admin/system/notifications', params as Record<string, unknown>)
}
