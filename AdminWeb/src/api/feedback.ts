import { get, post } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface FeedbackQuery {
  productCode?: string
  type?: string
  status?: string
  keyword?: string
  pageIndex?: number
  pageSize?: number
}

export interface FeedbackListItem {
  id: string
  productCode: string
  type: string
  title: string
  submitterUserId: string
  submitterUsername: string
  submitterName: string
  assigneeUserId?: string | null
  assigneeName?: string | null
  status: string
  isPublic: boolean
  voteCount: number
  revision: number
  createdAt: string
  updatedAt?: string | null
}

export interface FeedbackAttachment {
  id: string
  fileId: string
  fileName: string
  fileSize: number
  contentType?: string | null
  downloadUrl: string
  sortOrder: number
  createdAt: string
}

export interface FeedbackEvent {
  id: string
  fromStatus?: string | null
  toStatus: string
  actorUserId: string
  actorUsername: string
  actorName: string
  publicMessage?: string | null
  internalNote?: string | null
  createdAt: string
}

export interface FeedbackDetail extends FeedbackListItem {
  description: string
  attachments: FeedbackAttachment[]
  events: FeedbackEvent[]
}

export interface AssignFeedbackInput {
  assigneeUserId: string
}

export interface ProcessFeedbackInput {
  toStatus: string
  publicMessage?: string | null
  internalNote?: string | null
  expectedRevision: number
}

export function getFeedbacksApi(params: FeedbackQuery): Promise<PagedResult<FeedbackListItem>> {
  return get<PagedResult<FeedbackListItem>>('/admin/feedback', params as Record<string, unknown>)
}

export function getFeedbackDetailApi(id: string): Promise<FeedbackDetail> {
  return get<FeedbackDetail>(`/admin/feedback/${id}`)
}

export function assignFeedbackApi(id: string, data: AssignFeedbackInput): Promise<void> {
  return post<void>(`/admin/feedback/${id}/assign`, data)
}

export function processFeedbackApi(id: string, data: ProcessFeedbackInput): Promise<void> {
  return post<void>(`/admin/feedback/${id}/process`, data)
}

export function unpublishFeedbackApi(id: string): Promise<void> {
  return post<void>(`/admin/feedback/${id}/unpublish`)
}

export function downloadFeedbackAttachmentApi(id: string, fileId: string): Promise<Blob> {
  return get<Blob>(`/admin/feedback/${id}/attachments/${fileId}/download`, undefined, { responseType: 'blob' })
}
