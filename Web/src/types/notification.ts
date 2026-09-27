import type { PageResult } from './api';

export interface NotificationQuery {
  pageIndex?: number;
  pageSize?: number;
  isRead?: boolean;
  type?: string;
}

export interface NotificationDto {
  id: string;
  actorUserId: string | null;
  actorNickname: string | null;
  actorAvatar: string | null;
  type: string;
  title: string;
  content: string | null;
  bizType: string | null;
  bizId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationUnreadSummaryDto {
  total: number;
  byType: Record<string, number>;
}
