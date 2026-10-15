import { get, post, put } from '@/utils/request'
import type { PagedResult } from '@/types/api'

export interface WorkflowApplication {
  id: string
  applicationCode: string
  applicationName: string
  businessSystemCode: string
  category: string
  applicationType: 'dynamic' | 'business'
  bizType?: string | null
  currentVersionNo?: number | null
  enabled: boolean
}

export interface WorkflowDraft {
  applicationId: string
  revision: number
  designerData: Record<string, unknown>
  dataSchema: Record<string, unknown>
  formSchema: Record<string, unknown>
  uiSchema: Record<string, unknown>
  ruleSchema: Record<string, unknown>
  flowSchema: Record<string, unknown>
  settings: Record<string, unknown>
}

export interface SaveWorkflowDraft {
  expectedRevision: number
  designerData: Record<string, unknown>
  dataSchema: Record<string, unknown>
  formSchema: Record<string, unknown>
  uiSchema: Record<string, unknown>
  ruleSchema: Record<string, unknown>
  flowSchema: Record<string, unknown>
  settings: Record<string, unknown>
}

export interface WorkflowDesignerMetadata {
  dataTypes: string[]
  controls: Array<{ type: string; name: string; supportsDataSource: boolean; supportsColumns: boolean }>
  uiLayoutTypes: string[]
  dataSources: Array<{ code: string; name: string }>
}

export interface WorkflowUserReference {
  id: string
  name?: string | null
  state?: number | null
}

export interface WorkflowValidationResult {
  revision: number
  checksum: string
  compatibility: {
    hasPublishedVersion: boolean
    hasBreakingChanges: boolean
    changes: Array<{ severity: string; code: string; subject: string; message: string }>
  }
}

export interface WorkflowPreviewResult {
  revision: number
  checksum: string
  fieldStates: Array<{
    fieldKey: string
    visible: boolean
    required: boolean
    disabled: boolean
    clearValue: boolean
  }>
}

export function getWorkflowApplicationsApi(businessSystemCode: string): Promise<PagedResult<WorkflowApplication>> {
  return get<PagedResult<WorkflowApplication>>('/admin/workflow/applications', {
    businessSystemCode, pageIndex: 1, pageSize: 100
  })
}

export function createWorkflowApplicationApi(input: {
  applicationCode: string
  applicationName: string
  businessSystemCode: string
  category: string
  applicationType: 'dynamic'
  enabled: boolean
}): Promise<string> {
  return post<string>('/admin/workflow/applications/save', input)
}

export function getWorkflowDraftApi(id: string): Promise<WorkflowDraft> {
  return get<WorkflowDraft>(`/admin/workflow/applications/${id}/draft`)
}

export function saveWorkflowDraftApi(id: string, input: SaveWorkflowDraft): Promise<number> {
  return put<number>(`/admin/workflow/applications/${id}/draft`, input)
}

export function getWorkflowDesignerMetadataApi(): Promise<WorkflowDesignerMetadata> {
  return get<WorkflowDesignerMetadata>('/admin/workflow/metadata')
}

export function lookupWorkflowUsersApi(ids: string[]): Promise<WorkflowUserReference[]> {
  return post<WorkflowUserReference[]>('/admin/workflow/metadata/users/lookup', ids)
}

export function validateWorkflowDraftApi(id: string, expectedRevision: number): Promise<WorkflowValidationResult> {
  return post<WorkflowValidationResult>(`/admin/workflow/applications/${id}/validate`, { expectedRevision })
}

export function previewWorkflowDraftApi(id: string, expectedRevision: number): Promise<WorkflowPreviewResult> {
  return post<WorkflowPreviewResult>(`/admin/workflow/applications/${id}/preview`, {
    expectedRevision, data: {}, context: {}
  })
}
