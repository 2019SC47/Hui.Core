/** 对齐 Core/modules/System 用户端通知 DTO（/api/v1/notifications） */

/** Core NotificationTypes */
export const NOTIFICATION_TYPES = [
  { key: 'system', label: '系统' },
  { key: 'comment', label: '评论' },
  { key: 'reply', label: '回复' },
  { key: 'like', label: '点赞' },
  { key: 'follow', label: '关注' },
  { key: 'friend-request', label: '好友请求' },
] as const;

export interface NotificationDto {
  id: string;
  actorUserId: string | null;
  actorNickname: string | null;
  actorAvatar: string | null;
  type: string;
  title: string;
  content: string | null;
  /** 业务类型，用于点击后定位到具体内容 */
  bizType: string | null;
  bizId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationQuery {
  pageIndex?: number;
  pageSize?: number;
  isRead?: boolean;
  type?: string;
}

export interface NotificationUnreadSummaryDto {
  total: number;
  byType: Record<string, number>;
}
