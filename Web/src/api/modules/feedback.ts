import http from '@/api/http';
import type { PageResult } from '@/types/api';

export interface FeedbackSummary {
  id: string;
  productCode: string;
  type: string;
  title: string;
  status: string;
  isPublic?: boolean;
  voteCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface FeedbackAttachmentItem {
  id: string;
  fileId: string;
  fileName?: string;
  fileSize?: number;
  contentType?: string;
  downloadUrl?: string;
  sortOrder: number;
}

export interface FeedbackEventItem {
  id: string;
  actorUserId: string;
  actorName: string;
  fromStatus?: string;
  toStatus: string;
  publicMessage?: string;
  createdAt: string;
}

export interface FeedbackDetail extends FeedbackSummary {
  description: string;
  submitterUserId: string;
  revision: number;
  attachments: FeedbackAttachmentItem[];
  events: FeedbackEventItem[];
}

export interface FeedbackInput {
  productCode: string;
  type: string;
  title: string;
  description: string;
  attachmentFileIds: string[];
}

export interface FeedbackBoardItem {
  id: string;
  productCode: string;
  title: string;
  status: string;
  voteCount: number;
  votedByMe: boolean;
  submitterName: string;
  publishedAt?: string | null;
}

export interface FeedbackBoardDetail {
  id: string;
  productCode: string;
  title: string;
  description: string;
  status: string;
  voteCount: number;
  votedByMe: boolean;
  submitterName: string;
  publishedAt?: string | null;
}

export interface FeedbackBoardQuery {
  pageIndex: number;
  pageSize?: number;
  productCode?: string;
}

export const feedbackProductOptions = [
  { value: 'web', label: '互联网 Web' },
  { value: 'app', label: '移动应用' },
  { value: 'game', label: '游戏 ProjectEve' },
  { value: 'desktop', label: '桌面端' },
  { value: 'adminweb', label: '管理后台' },
  { value: 'core_api', label: '平台核心接口' },
];

export const feedbackTypeOptions = [
  { value: 'bug', label: '问题反馈' },
  { value: 'feature', label: '功能建议' },
  { value: 'experience', label: '体验改进' },
];

export function getProductLabel(code?: string): string {
  if (!code) return '全部产品';
  const found = feedbackProductOptions.find((p) => p.value === code);
  return found ? found.label : code;
}

export function getStatusLabel(status?: string): string {
  switch (status) {
    case 'pending':
      return '待处理';
    case 'processing':
      return '处理中';
    case 'resolved':
      return '已采纳/已解决';
    case 'rejected':
      return '未采纳';
    case 'closed':
      return '已关闭';
    default:
      return status || '—';
  }
}

export const getFeedbacks = (pageIndex: number, pageSize = 20) =>
  http.get<PageResult<FeedbackSummary>, PageResult<FeedbackSummary>>('/v1/feedback/mine', {
    params: { pageIndex, pageSize },
  });

export const getFeedback = (id: string) =>
  http.get<FeedbackDetail, FeedbackDetail>(`/v1/feedback/${id}`);

export const createFeedback = (input: FeedbackInput) =>
  http.post<{ id: string }, { id: string }>('/v1/feedback', input);

export const supplementFeedback = (id: string, message: string) =>
  http.post<void, void>(`/v1/feedback/${id}/supplement`, {
    message,
    attachmentFileIds: [],
  });

export const getFeedbackBoard = (query: FeedbackBoardQuery) =>
  http.get<PageResult<FeedbackBoardItem>, PageResult<FeedbackBoardItem>>('/v1/feedback/board', {
    params: query,
  });

export const getFeedbackBoardDetail = (id: string) =>
  http.get<FeedbackBoardDetail, FeedbackBoardDetail>(`/v1/feedback/board/${id}`);

export const publishFeedback = (id: string) =>
  http.post<void, void>(`/v1/feedback/${id}/publish`);

export const unpublishFeedback = (id: string) =>
  http.post<void, void>(`/v1/feedback/${id}/unpublish`);

export const voteFeedback = (id: string) =>
  http.post<void, void>(`/v1/feedback/${id}/vote`);

export const unvoteFeedback = (id: string) =>
  http.delete<void, void>(`/v1/feedback/${id}/vote`);

export const getFeedbackProducts = () =>
  http.get<string[], string[]>('/v1/feedback/products');

export const getFeedbackTypes = () =>
  http.get<string[], string[]>('/v1/feedback/types');
