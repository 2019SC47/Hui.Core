import { NOTIFICATION_BIZ_TYPE } from '@/api/notification';
import type { NotificationUnreadSummary } from '@/api/notification';

/** 跳转表按 bizType 建；表里没有的 bizType 一律视为不可跳转，不做假跳转。 */
const BIZ_ROUTES: Record<string, (bizId: string) => string> = {
  [NOTIFICATION_BIZ_TYPE.blog]: (bizId) => `/pages/blog/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.forumTopic]: (bizId) => `/pages/forum/detail?id=${bizId}`,
  topic: (bizId) => `/pages/forum/detail?id=${bizId}`,
  forum: (bizId) => `/pages/forum/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.spacePost]: (bizId) => `/pages/space/detail?id=${bizId}`,
  feed: (bizId) => `/pages/space/detail?id=${bizId}`,
  post: (bizId) => `/pages/space/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.video]: (bizId) => `/pages/video/detail?id=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.user]: (bizId) => `/pages/space/user?userId=${bizId}`,
  space: (bizId) => `/pages/space/user?userId=${bizId}`,
  [NOTIFICATION_BIZ_TYPE.friendRequest]: () => '/pages/social/requests',
};

/** 单条通知的跳转地址；缺 bizType / bizId 或类型未登记都返回空串，由界面决定点击语义。 */
export function notificationRouteOf(item: { bizType?: string; bizId?: string }): string {
  if (!item.bizType || !item.bizId) {
    return '';
  }

  const bt = item.bizType.trim().toLowerCase();
  const id = item.bizId.trim();
  if (!bt || !id) {
    return '';
  }

  const buildRoute = BIZ_ROUTES[bt];

  return buildRoute ? buildRoute(id) : '';
}

/** 单个 type 的未读数；summary 未到达或该 type 缺席都按 0，不显示假数字。 */
export function typeUnread(summary: NotificationUnreadSummary | null, type: string): number {
  if (!summary) {
    return 0;
  }

  return type ? summary.byType[type] ?? 0 : summary.total;
}

/**
 * 本地扣减一条未读（标记已读、删除未读都走这里），返回新对象触发视图更新。
 * 服务端汇总只增不减的情况不存在，这里统一夹 0，防止并发请求把数字扣成负数。
 */
export function decreaseUnread(
  summary: NotificationUnreadSummary | null,
  type: string
): NotificationUnreadSummary | null {
  if (!summary) {
    return summary;
  }

  const byType = { ...summary.byType };
  if (byType[type] !== undefined) {
    byType[type] = Math.max(0, byType[type] - 1);
  }

  return { total: Math.max(0, summary.total - 1), byType };
}
