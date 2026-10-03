import { API_PATHS } from '@/config';
import { del, get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 服务端 NotificationTypes 的全部取值，列表按 type 决定图标与跳转。 */
export const NOTIFICATION_TYPE = {
  system: 'system',
  comment: 'comment',
  reply: 'reply',
  mention: 'mention',
  like: 'like',
  follow: 'follow',
  friendRequest: 'friend-request',
} as const;

/**
 * 服务端写入的 bizType 取值来自各模块：blog / forum-topic / space-post / video / user / friend-request，
 * 系统通知可以没有 bizType，因此跳转表要允许空。
 * mention 通知的 bizId 是根内容 Id（评论/回复里的 @ 也跳回所属帖子），不是评论行 Id。
 */
export const NOTIFICATION_BIZ_TYPE = {
  blog: 'blog',
  forumTopic: 'forum-topic',
  spacePost: 'space-post',
  video: 'video',
  user: 'user',
  friendRequest: 'friend-request',
} as const;

/** 服务端 NotificationDto：触发人昵称与头像已内联，列表展示不需要再查用户批量资料。 */
export interface Notification {
  id: string;
  /** 触发人 userId，系统通知为空。 */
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
  return get<PageResult<Notification>>(API_PATHS.notifications, { ...query });
}

/** 未读数单独取，避免为了角标拉一整页列表。 */
export function getUnreadCount(): Promise<number> {
  return get<number>(API_PATHS.notificationUnreadCount);
}

export function markRead(id: string): Promise<void> {
  return post<void>(API_PATHS.notificationRead(id));
}

/** 全部已读不区分当前筛选条件，一次清掉该用户所有未读。 */
export function markAllRead(): Promise<void> {
  return post<void>(API_PATHS.notificationReadAll);
}

/** 服务端 NotificationUnreadSummaryDto：type 取值与 NOTIFICATION_TYPE 一致，缺席的 type 不在 byType 里。 */
export interface NotificationUnreadSummary {
  total: number;
  byType: Record<string, number>;
}

export function getUnreadSummary(): Promise<NotificationUnreadSummary> {
  return get<NotificationUnreadSummary>(API_PATHS.notificationUnreadSummary);
}

/** 单条删除：DELETE 成功是 200 + ApiResponse（data 为 null）；未读记录删除后未读数会同步减少。 */
export function deleteNotification(id: string): Promise<void> {
  return del<void>(API_PATHS.notificationItem(id));
}

/** 清空已读：DELETE notifications/read 成功是 200 + ApiResponse（data 为 null），删除该用户全部已读记录，不影响未读与未读汇总。 */
export function clearRead(): Promise<void> {
  return del<void>(API_PATHS.notificationDeleteRead);
}
