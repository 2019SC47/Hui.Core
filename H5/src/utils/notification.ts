import type { RouteLocationRaw } from 'vue-router';

import type { NotificationUnreadSummaryDto } from '@/types/notification';

/** 对齐 Core 的 NotificationTypes 与各模块写入的 bizType，在 H5 侧的图标、文案与跳转映射 */

/** 图标唯一源是 common/iconfont 的副本，这里只取已有 class，不在 H5 内另造命名 */
const icons: Record<string, string> = {
  like: 'icon-dianzan',
  comment: 'icon-pinglun',
  reply: 'icon-huifu',
  mention: 'icon-a-chaosongrenchaosongyonghu-02',
  follow: 'icon-guanzhu',
  'friend-request': 'icon-yonghu1',
  system: 'icon-xiaoxi',
};

const labels: Record<string, string> = {
  like: '点赞',
  comment: '评论',
  reply: '回复',
  mention: '提及',
  follow: '关注',
  'friend-request': '好友申请',
  system: '系统',
};

/** 服务端 type 只接受单值，一个筛选项对应一个类型，不做「点赞评论」这类合并 */
export const NOTIFICATION_TYPE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: '全部类型' },
  ...['like', 'comment', 'reply', 'mention', 'follow', 'friend-request', 'system'].map((value) => ({
    value,
    label: labels[value] ?? value,
  })),
];

/**
 * 跳转表按 bizType 建，只登记 H5 真实有页面的类型。
 * friend-request 在 H5 没有好友申请列表页（通讯录只到好友），不造假路由，点开只标记已读。
 */
const detailRoutes: Record<string, (bizId: string) => RouteLocationRaw> = {
  blog: (bizId) => ({ name: 'blog-detail', params: { id: bizId } }),
  'forum-topic': (bizId) => ({ name: 'topic-detail', params: { id: bizId } }),
  topic: (bizId) => ({ name: 'topic-detail', params: { id: bizId } }),
  forum: (bizId) => ({ name: 'topic-detail', params: { id: bizId } }),
  'space-post': (bizId) => ({ name: 'feed-detail', params: { id: bizId } }),
  feed: (bizId) => ({ name: 'feed-detail', params: { id: bizId } }),
  post: (bizId) => ({ name: 'feed-detail', params: { id: bizId } }),
  video: (bizId) => ({ name: 'video-detail', params: { id: bizId } }),
  user: (bizId) => ({ name: 'user-home', params: { userId: bizId } }),
  space: (bizId) => ({ name: 'user-home', params: { userId: bizId } }),
};

export function notificationIcon(type: string): string {
  return icons[type] ?? icons.system;
}

export function notificationTypeLabel(type: string): string {
  return labels[type] ?? '通知';
}

export function notificationTarget(
  bizType: string | null | undefined,
  bizId: string | null | undefined,
): RouteLocationRaw | null {
  if (!bizType || !bizId) {
    return null;
  }
  const bt = bizType.trim().toLowerCase();
  const id = bizId.trim();
  if (!bt || !id) {
    return null;
  }
  const buildRoute = detailRoutes[bt];
  return buildRoute ? buildRoute(id) : null;
}

/** 未读汇总取值：type 传空串表示全部未读 */
export function notificationUnread(summary: NotificationUnreadSummaryDto | null, type: string): number {
  if (!summary) {
    return 0;
  }
  return type ? (summary.byType[type] ?? 0) : summary.total;
}
