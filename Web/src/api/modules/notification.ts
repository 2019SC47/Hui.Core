import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  NotificationDto,
  NotificationQuery,
  NotificationUnreadSummaryDto,
} from '@/types/notification';

/** 对齐 Core/modules/System 用户端通知中心（/api/v1/notifications） */

export async function getNotifications(
  input: NotificationQuery = {},
): Promise<PageResult<NotificationDto>> {
  return await http.get<PageResult<NotificationDto>, PageResult<NotificationDto>>(
    '/v1/notifications',
    { params: input },
  );
}

export async function getUnreadCount(): Promise<number> {
  return await http.get<number, number>('/v1/notifications/unread-count');
}

export async function getUnreadSummary(): Promise<NotificationUnreadSummaryDto> {
  return await http.get<NotificationUnreadSummaryDto, NotificationUnreadSummaryDto>(
    '/v1/notifications/unread-summary',
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  await http.post<void, void>(`/v1/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await http.post<void, void>('/v1/notifications/read-all');
}

export async function deleteNotification(id: string): Promise<void> {
  await http.delete<void, void>(`/v1/notifications/${id}`);
}

export async function clearReadNotifications(): Promise<void> {
  await http.delete<void, void>('/v1/notifications/read');
}
