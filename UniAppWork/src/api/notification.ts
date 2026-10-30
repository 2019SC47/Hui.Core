import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** Core NotificationDto：触发人资料已内联，列表展示不需要再查用户。 */
export interface Notification {
  id: string;
  actorUserId?: string;
  actorNickname?: string;
  actorAvatar?: string;
  type: string;
  title: string;
  content?: string;
  bizType?: string;
  bizId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface NotificationQuery {
  pageIndex: number;
  pageSize: number;
  isRead?: boolean;
  type?: string;
}

export function listNotifications(query: NotificationQuery): Promise<PageResult<Notification>> {
  return get<PageResult<Notification>>(API_PATHS.notifications.list, { ...query });
}

export function getUnreadCount(): Promise<number> {
  return get<number>(API_PATHS.notifications.unreadCount);
}

export function markRead(id: string): Promise<void> {
  return post<void>(API_PATHS.notifications.read(id));
}

/** 全部已读不分筛选条件，一次清掉该用户所有未读。 */
export function markAllRead(): Promise<void> {
  return post<void>(API_PATHS.notifications.readAll);
}

export function deleteNotification(id: string): Promise<void> {
  return del<void>(API_PATHS.notifications.item(id));
}

/**
 * 本端已登记的 OA 落点（CoreAgent 124000 契约）。
 * oa.notice 走公告详情、oa.meeting 走会议详情；未登记 BizType 或缺业务对象 Id 只标已读，不跨项目兜底。
 */
const OA_DETAIL_TYPES: Record<string, string> = {
  'oa.leave': 'leave',
  'oa.trip': 'trip',
  'oa.overtime': 'overtime',
  'oa.expense': 'expense',
  'oa.vehicle': 'vehicle',
  'oa.seal': 'seal',
  'oa.supply': 'supply',
  'oa.visitor': 'visitor',
  'oa.certificate-loan': 'certificate',
  'oa.asset-loan': 'asset',
};

/** 命中本端页面时返回深链，未登记 BizType 或缺业务对象 Id 返回空串。 */
export function notificationDeepLink(row: Notification): string {
  if (!row.bizType || !row.bizId) {
    return '';
  }

  const bt = row.bizType.trim().toLowerCase();
  const id = row.bizId.trim();
  if (!bt || !id) {
    return '';
  }

  if (bt === 'oa.notice') {
    return `/pages/oa/notice?id=${id}`;
  }
  if (bt === 'oa.meeting') {
    return `/pages/oa/meeting?id=${id}`;
  }
  if (bt === 'oa.circulation') {
    return `/pages/oa/circulation?id=${id}`;
  }
  if (bt === 'workflow.task' || bt === 'workflow.instance') {
    return `/pages/workflow/instance?id=${id}`;
  }
  if (bt === 'erp.goods-receipt') {
    return `/pages/erp/goods-receipt?id=${id}`;
  }

  const type = OA_DETAIL_TYPES[bt];
  if (type) {
    return `/pages/oa/detail?type=${type}&id=${id}`;
  }

  return '';
}
