import { get, post } from './client'

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  pageIndex: number
  pageSize: number
}

export interface SupplierOption {
  id: string
  code: string
  name: string
}

export interface Qualification {
  id: string
  supplierId: string
  supplierCode: string
  supplierName: string
  category: string
  name: string
  status: string
  effectiveFrom: string
  validUntil: string | null
  expireState: 'valid' | 'expiring' | 'expired' | 'none'
  remark: string | null
  revision: number
  attachmentCount: number
  createdBy: string
  createdByName: string | null
  createdAt: string
  updatedAt: string | null
}

export interface Attachment {
  fileId: string
  fileName: string
  fileSize: number
  sortOrder: number
}

export interface QualificationDetail extends Qualification {
  attachments: Attachment[]
}

export interface SaveQualificationInput {
  id?: string
  commandId: string
  expectedRevision: number
  supplierId: string
  category: string
  name: string
  effectiveFrom: string
  validUntil?: string | null
  remark?: string | null
}

export interface QualificationCommandResult {
  id: string
  revision: number
  replayed: boolean
}

export interface ReviewDraft {
  id: string
  supplierId: string
  supplierCode: string
  supplierName: string
  reviewerUserId: string
  reviewerName: string | null
  summary: string
  conclusion: 'approved' | 'rejected' | null
  revision: number
  createdAt: string
  updatedAt: string | null
}

export interface SaveReviewDraftInput {
  id?: string
  supplierId: string
  summary: string
  conclusion?: 'approved' | 'rejected' | null
  expectedRevision: number
}

export interface QualificationQuery {
  supplierId?: string
  keyword?: string
  expireState?: string
  pageIndex: number
  pageSize: number
}

/** GET /api/v1/admin/srm/suppliers/options */
export function getSupplierOptionsApi(keyword?: string): Promise<SupplierOption[]> {
  return get<SupplierOption[]>('/v1/admin/srm/suppliers/options', keyword ? { keyword } : undefined)
}

/** GET /api/v1/admin/srm/qualifications */
export function getQualificationsApi(query: QualificationQuery): Promise<PagedResult<Qualification>> {
  return get<PagedResult<Qualification>>('/v1/admin/srm/qualifications', query)
}

/** GET /api/v1/admin/srm/qualifications/{id} */
export function getQualificationApi(id: string): Promise<QualificationDetail> {
  return get<QualificationDetail>(`/v1/admin/srm/qualifications/${id}`)
}

/** POST /api/v1/admin/srm/qualifications/save */
export function saveQualificationApi(input: SaveQualificationInput): Promise<QualificationCommandResult> {
  return post<QualificationCommandResult>('/v1/admin/srm/qualifications/save', input)
}

/** GET /api/v1/admin/srm/review-drafts */
export function getReviewDraftsApi(query: {
  supplierId?: string
  keyword?: string
  pageIndex: number
  pageSize: number
}): Promise<PagedResult<ReviewDraft>> {
  return get<PagedResult<ReviewDraft>>('/v1/admin/srm/review-drafts', query)
}

/** POST /api/v1/admin/srm/review-drafts/save */
export function saveReviewDraftApi(input: SaveReviewDraftInput): Promise<ReviewDraft> {
  return post<ReviewDraft>('/v1/admin/srm/review-drafts/save', input)
}
