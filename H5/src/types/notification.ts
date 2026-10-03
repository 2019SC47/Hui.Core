/** 对齐 Core `/api/v1/notifications`（System 模块 NotificationController），控制器类级 [Authorize]，全部需要登录 */

/** Core 的 NotificationTypes 词表，决定行的图标与文案 */
export type NotificationType = 'system' | 'comment' | 'reply' | 'mention' | 'like' | 'follow' | 'friend-request';

export interface NotificationDto {
  id: string;
  /** 触发人，系统通知为 null */
  actorUserId: string | null;
  /** 昵称与头像由 Core 在列表里内联返回，不需要再打 /users/batch */
  actorNickname: string | null;
  actorAvatar: string | null;
  /** 服务端只写入 NotificationTypes 常量，未知值按系统通知渲染 */
  type: string;
  title: string;
  content: string | null;
  /** blog / forum-topic / space-post / video / user / friend-request，系统通知可能没有 */
  bizType: string | null;
  bizId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationQueryInput {
  pageIndex: number;
  pageSize: number;
  /** 不传表示不限已读状态，传 false 只看未读 */
  isRead?: boolean;
  type?: string;
}

export interface NotificationUnreadSummaryDto {
  total: number;
  byType: Record<string, number>;
}
