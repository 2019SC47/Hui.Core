import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 服务端 NotificationTypes 的全部取值，列表按 type 决定图标与跳转。 */
export const NOTIFICATION_TYPE = {
  system: 'system',
  comment: 'comment',
  reply: 'reply',
  like: 'like',
  follow: 'follow',
  friendRequest: 'friend-request',
} as const;

/**
 * 服务端写入的 bizType 取值来自各模块：blog / forum-topic / space-post / user / friend-request，
 * 系统通知可以没有 bizType，因此跳转表要允许空。
 */
export const NOTIFICATION_BIZ_TYPE = {
  blog: 'blog',
  forumTopic: 'forum-topic',
  spacePost: 'space-post',
  user: 'user',
  friendRequest: 'friend-request',
} as const;

export interface Notification {
  id: string;
  /** 触发人，系统通知为空。服务端不返回触发人昵称与头像，需要再查用户批量资料。 */
  actorUserId?: string;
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
