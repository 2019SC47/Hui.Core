import { get, post } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// 契约对齐 Core/modules/QMS：InspectionAdminController + InspectionContracts.cs（qms.inspection.manage）
// 首片仅检验项目与方案基础维护六条端点，无删除等其他能力，不要扩展路径。

export interface InspectionQuery extends PagedRequest {
  enabled?: boolean
}

export type InspectionMeasurementType = 'qualitative' | 'quantitative'

export interface InspectionItem {
  id: string
  code: string
  name: string
  measurementType: string
  unit?: string | null
  enabled: boolean
  revision: number
}

export interface InspectionPlan {
  id: string
  code: string
  name: string
  enabled: boolean
  revision: number
}

export interface InspectionPlanLine {
  lineNo: number
  inspectionItemId: string
  itemCode: string
  itemName: string
  measurementType: string
  unit?: string | null
  itemEnabled: boolean
  acceptanceCriteria: string
  isRequired: boolean
}

export interface InspectionPlanDetail extends InspectionPlan {
  lines: InspectionPlanLine[]
}

export interface SaveInspectionItemInput {
  id?: string | null
  expectedRevision?: number
  code: string
  name: string
  measurementType: string
  unit?: string | null
  enabled: boolean
}

export interface SaveInspectionPlanLineInput {
  inspectionItemId: string
  acceptanceCriteria: string
  isRequired: boolean
}

export interface SaveInspectionPlanInput {
  id?: string | null
  expectedRevision?: number
  code: string
  name: string
  enabled: boolean
  lines: SaveInspectionPlanLineInput[]
}

export function getInspectionItemsApi(query: InspectionQuery): Promise<PagedResult<InspectionItem>> {
  return get('/admin/qms/inspection-items', query as unknown as Record<string, unknown>)
}

export function getInspectionItemApi(id: string): Promise<InspectionItem> {
  return get(`/admin/qms/inspection-items/${id}`)
}

export function saveInspectionItemApi(input: SaveInspectionItemInput): Promise<InspectionItem> {
  return post('/admin/qms/inspection-items/save', input)
}

export function getInspectionPlansApi(query: InspectionQuery): Promise<PagedResult<InspectionPlan>> {
  return get('/admin/qms/inspection-plans', query as unknown as Record<string, unknown>)
}

export function getInspectionPlanApi(id: string): Promise<InspectionPlanDetail> {
  return get(`/admin/qms/inspection-plans/${id}`)
}

export function saveInspectionPlanApi(input: SaveInspectionPlanInput): Promise<InspectionPlanDetail> {
  return post('/admin/qms/inspection-plans/save', input)
}
