import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/Drawing：DrawingAdminController + DrawingDtos.cs（drawing.manage）
// 首片仅草稿版次登记四条端点，无发布/冻结/删除，不要扩展路径。

export interface DrawingQuery extends PagedRequest {
  materialId?: string
  keyword?: string
}

export interface DrawingAttachment {
  fileId: string
  fileName: string
  fileSize: number
  sortOrder: number
}

export interface DrawingRevision {
  id: string
  revisionNo: number
  status: string
  note?: string | null
  createdBy: string
  createdByName?: string | null
  createdAt: string
  attachments: DrawingAttachment[]
}

export interface DrawingSheet {
  id: string
  materialId: string
  drawingNo: string
  materialCode: string
  materialName: string
  specification?: string | null
  revision: number
  revisionNo: number
  status: string
  attachmentCount: number
  note?: string | null
  createdBy: string
  createdByName?: string | null
  createdAt: string
  updatedAt?: string | null
}

export interface DrawingSheetDetail extends DrawingSheet {
  revisions: DrawingRevision[]
}

export interface DrawingAttachmentInput {
  fileId: string
  sortOrder: number
}

export interface SaveDrawingInput {
  id?: string | null
  commandId: string
  expectedRevision: number
  materialId: string
  drawingNo: string
  note?: string | null
  attachments?: DrawingAttachmentInput[] | null
}

export interface ReviseDrawingInput {
  commandId: string
  expectedRevision: number
  note?: string | null
  attachments?: DrawingAttachmentInput[] | null
}

export interface DrawingCommandResult {
  id: string
  revision: number
  revisionNo: number
  status: string
  replayed: boolean
}

export function getDrawingSheetsApi(query: DrawingQuery): Promise<PagedResult<DrawingSheet>> {
  return get('/admin/erp/drawings', query as unknown as Record<string, unknown>)
}

export function getDrawingSheetApi(id: string): Promise<DrawingSheetDetail> {
  return get(`/admin/erp/drawings/${id}`)
}

export function saveDrawingSheetApi(input: SaveDrawingInput): Promise<DrawingCommandResult> {
  return post('/admin/erp/drawings/save', input)
}

export function reviseDrawingSheetApi(id: string, input: ReviseDrawingInput): Promise<DrawingCommandResult> {
  return post(`/admin/erp/drawings/${id}/revisions`, input)
}

export function newCommandId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
}
