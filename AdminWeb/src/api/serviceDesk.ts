import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/ServiceDesk：ServiceDeskAdminController + ServiceDeskDtos.cs（servicedesk.manage）
// 首片无关闭/申请人确认/SLA 端点，不要扩展这些路径。

export type ServiceDeskStatus = 'OPEN' | 'ASSIGNED' | 'PROCESSING'

export interface ServiceDeskRequestQuery extends PagedRequest {
  status?: string
  assigneeUserId?: string
  requesterUserId?: string
}

export interface ServiceDeskRequest {
  id: string
  title: string
  description?: string | null
  status: string
  requesterUserId: string
  requesterName?: string | null
  assigneeUserId?: string | null
  assigneeName?: string | null
  revision: number
  createdAt: string
  updatedAt?: string | null
}

export interface ServiceDeskNote {
  id: string
  kind: string
  content: string
  assigneeUserId?: string | null
  requestRevision: number
  createdBy: string
  createdByName?: string | null
  createdAt: string
}

export interface ServiceDeskHandlerQuery extends PagedRequest {
  // 仅 keyword，与 Core ServiceDeskHandlerQuery 一致
}

export interface ServiceDeskHandlerOption {
  userId: string
  employeeNo: string
  name: string
}

export interface AssignServiceDeskRequestInput {
  commandId: string
  expectedRevision: number
  assigneeUserId: string
  content: string
}

export interface AddServiceDeskNoteInput {
  commandId: string
  expectedRevision: number
  content: string
}

export interface ServiceDeskCommandResult {
  id: string
  revision: number
  status: string
  replayed: boolean
}

export function getServiceDeskRequestsApi(query: ServiceDeskRequestQuery): Promise<PagedResult<ServiceDeskRequest>> {
  return get('/admin/service-desk/requests', query as unknown as Record<string, unknown>)
}

export function getServiceDeskRequestApi(id: string): Promise<ServiceDeskRequest> {
  return get(`/admin/service-desk/requests/${id}`)
}

export function getServiceDeskHandlerOptionsApi(query: ServiceDeskHandlerQuery): Promise<PagedResult<ServiceDeskHandlerOption>> {
  return get('/admin/service-desk/handlers/options', query as unknown as Record<string, unknown>)
}

export function getServiceDeskNotesApi(requestId: string, query: PagedRequest): Promise<PagedResult<ServiceDeskNote>> {
  return get(`/admin/service-desk/requests/${requestId}/notes`, query as unknown as Record<string, unknown>)
}

export function assignServiceDeskRequestApi(requestId: string, input: AssignServiceDeskRequestInput): Promise<ServiceDeskCommandResult> {
  return post(`/admin/service-desk/requests/${requestId}/assign`, input)
}

export function addServiceDeskNoteApi(requestId: string, input: AddServiceDeskNoteInput): Promise<ServiceDeskCommandResult> {
  return post(`/admin/service-desk/requests/${requestId}/notes`, input)
}

export function newCommandId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
}
