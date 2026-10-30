import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/CRM：CrmLeadAdminController + CrmLeadDtos.cs（crm.manage）
// 首片无商机/转客户/删除/导入端点，不要扩展这些路径。

export interface CrmLeadQuery extends PagedRequest {
  keyword?: string
  ownerUserId?: string
}

export interface CrmLead {
  id: string
  title: string
  companyName: string
  contactName?: string | null
  contactPhone?: string | null
  ownerUserId: string
  ownerName?: string | null
  description?: string | null
  revision: number
  createdAt: string
  updatedAt?: string | null
}

export interface CrmOwnerOption {
  userId: string
  employeeNo: string
  name: string
}

export interface CrmActivity {
  id: string
  content: string
  occurredAt: string
  createdBy: string
  createdByName?: string | null
  createdAt: string
}

export interface SaveCrmLeadInput {
  id?: string | null
  expectedRevision?: number
  title: string
  companyName: string
  contactName?: string | null
  contactPhone?: string | null
  ownerUserId: string
  description?: string | null
}

export interface CrmLeadSaveResult {
  id: string
  revision: number
}

export interface AddCrmActivityInput {
  commandId: string
  expectedRevision: number
  content: string
  occurredAt: string
}

export interface CrmActivityResult {
  id: string
  leadRevision: number
  replayed: boolean
}

export function getCrmLeadsApi(query: CrmLeadQuery): Promise<PagedResult<CrmLead>> {
  return get('/admin/crm/leads', query as unknown as Record<string, unknown>)
}

export function getCrmLeadApi(id: string): Promise<CrmLead> {
  return get(`/admin/crm/leads/${id}`)
}

export function saveCrmLeadApi(input: SaveCrmLeadInput): Promise<CrmLeadSaveResult> {
  return post('/admin/crm/leads/save', input)
}

export function getCrmOwnerOptionsApi(query: PagedRequest): Promise<PagedResult<CrmOwnerOption>> {
  return get('/admin/crm/owners/options', query as unknown as Record<string, unknown>)
}

export function getCrmActivitiesApi(leadId: string, query: PagedRequest): Promise<PagedResult<CrmActivity>> {
  return get(`/admin/crm/leads/${leadId}/activities`, query as unknown as Record<string, unknown>)
}

export function addCrmActivityApi(leadId: string, input: AddCrmActivityInput): Promise<CrmActivityResult> {
  return post(`/admin/crm/leads/${leadId}/activities`, input)
}

export function newCommandId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`
}
