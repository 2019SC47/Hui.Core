import http from '@/api/http';
import type { PageResult } from '@/types/api';

export interface FeedbackSummary {
  id: string;
  productCode: string;
  type: string;
  title: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FeedbackDetail extends FeedbackSummary {
  description: string;
  submitterUserId: string;
  revision: number;
  attachments: { id: string; fileId: string; sortOrder: number }[];
  events: { id: string; actorUserId: string; actorName: string; fromStatus?: string; toStatus: string; publicMessage?: string; createdAt: string }[];
}

export interface FeedbackInput {
  productCode: string;
  type: string;
  title: string;
  description: string;
  attachmentFileIds: string[];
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
