import { post } from '@/utils/request'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

export interface SendNotificationInput {
  userId?: string | null
  title: string
  content?: string | null
}

/**
 * 发送系统通知：userId 为空时向全体启用用户广播，返回实际接收人数。
 */
export async function sendSystemNotificationApi(data: SendNotificationInput): Promise<number> {
  if (isMock) {
    return Promise.resolve(data.userId ? 1 : 128)
  }
  return post<number>('/admin/system/notifications', data)
}
