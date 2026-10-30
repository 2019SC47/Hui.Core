import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/SRM：SrmAdminController + SrmAdminDtos.cs（srm.manage）
// 首片仅资质登记与内部评审草稿，无撤销/准入批准/删除，不要扩展路径。

export interface SrmSupplierOption {
  id: string
  code: string
  name: string
}

export type SrmExpireState = 'valid' | 'expiring' | 'expired' | 'none'

export interface SrmQualificationQuery extends PagedRequest {
  supplierId?: string
  keyword?: string
  expireState?: SrmExpireState
}

export interface SrmAttachment {
  fileId: string
  fileName: string
  fileSize: number
  sortOrder: number
}

export interface SrmQualification {
  id: string
  supplierId: string
  supplierCode: string
  supplierName: string
  category: string
  name: string
  status: string
  effectiveFrom: string
  validUntil?: string | null
  expireState: string
  remark?: string | null
  revision: number
  attachmentCount: number
  createdBy: string
  createdByName?: string | null
  createdAt: string
  updatedAt?: string | null
}

export interface SrmQualificationDetail extends SrmQualification {
  attachments: SrmAttachment[]
}

export interface SrmAttachmentInput {
  fileId: string
  sortOrder: number
}

export interface SaveSrmQualificationInput {
  id?: string | null
  commandId: string
  expectedRevision: number
  supplierId: string
  category: string
  name: string
  effectiveFrom: string
  validUntil?: string | null
  remark?: string | null
  attachments?: SrmAttachmentInput[] | null
}

export interface SrmQualificationCommandResult {
  id: string
  revision: number
  replayed: boolean
}

export interface SrmReviewDraftQuery extends PagedRequest {
  supplierId?: string
  keyword?: string
}

export interface SrmReviewDraft {
  id: string
  supplierId: string
  supplierCode: string
  supplierName: string
  reviewerUserId: string
  reviewerName?: string | null
  summary: string
  conclusion?: string | null
  revision: number
  createdAt: string
  updatedAt?: string | null
}

export interface SaveSrmReviewDraftInput {
  id?: string | null
  supplierId: string
  summary: string
  conclusion?: string | null
  expectedRevision: number
}

export function getSrmSupplierOptionsApi(keyword?: string): Promise<SrmSupplierOption[]> {
  return get('/admin/srm/suppliers/options', keyword ? { keyword } : undefined)
}

export function getSrmQualificationsApi(query: SrmQualificationQuery): Promise<PagedResult<SrmQualification>> {
  return get('/admin/srm/qualifications', query as unknown as Record<string, unknown>)
}

export function getSrmQualificationApi(id: string): Promise<SrmQualificationDetail> {
  return get(`/admin/srm/qualifications/${id}`)
}

export function saveSrmQualificationApi(input: SaveSrmQualificationInput): Promise<SrmQualificationCommandResult> {
  return post('/admin/srm/qualifications/save', input)
}

export function getSrmReviewDraftsApi(query: SrmReviewDraftQuery): Promise<PagedResult<SrmReviewDraft>> {
  return get('/admin/srm/review-drafts', query as unknown as Record<string, unknown>)
}

export function getSrmReviewDraftApi(id: string): Promise<SrmReviewDraft> {
  return get(`/admin/srm/review-drafts/${id}`)
}

export function saveSrmReviewDraftApi(input: SaveSrmReviewDraftInput): Promise<SrmReviewDraft> {
  return post('/admin/srm/review-drafts/save', input)
}

export function newCommandId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
}
