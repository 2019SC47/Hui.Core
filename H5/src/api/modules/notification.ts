import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  NotificationDto,
  NotificationQueryInput,
  NotificationUnreadSummaryDto,
} from '@/types/notification';

/** 对齐 Core/modules/System 的 NotificationController（/api/v1/notifications），全部需要登录 */

export async function getNotifications(
  input: NotificationQueryInput,
): Promise<PageResult<NotificationDto>> {
  return await http.get<PageResult<NotificationDto>, PageResult<NotificationDto>>(
    '/v1/notifications',
    { params: input },
  );
}

/** 单个未读数，入口只关心总数时用，比 unread-summary 少一次分组 */
export async function getUnreadCount(): Promise<number> {
  return await http.get<number, number>('/v1/notifications/unread-count');
}

/** 入口角标和类型筛选计数共用一次分组结果；角标失败不该弹 Toast 打断浏览，保持静默 */
export async function getUnreadSummary(): Promise<NotificationUnreadSummaryDto> {
  return await http.get<NotificationUnreadSummaryDto, NotificationUnreadSummaryDto>(
    '/v1/notifications/unread-summary',
    { silentError: true },
  );
}

/** 以下写操作 Core 走 SuccessAsync，成功是 200 + ApiResponse（data 为 null）；Core 没有 204/NoContent 端点 */
export async function markRead(id: string): Promise<void> {
  await http.post<void, void>(`/v1/notifications/${id}/read`);
}

/** 全部已读不区分当前筛选，一次清掉该用户所有未读 */
export async function markAllRead(): Promise<void> {
  await http.post<void, void>('/v1/notifications/read-all');
}

export async function removeNotification(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/notifications/${id}`);
}

/** 只删已读，未读保留，所以清空后列表仍可能有余下内容 */
export async function clearRead(): Promise<void> {
  await http.delete<void, void>('/v1/notifications/read');
}
