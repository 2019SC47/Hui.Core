import { get, post, put, del } from '@/utils/request'
import type { PagedResult, PagedRequest } from '@/types/api'

// ---------------- 应用管理 ----------------

export interface WorkflowApplication {
  id: string
  applicationCode: string
  applicationName: string
  businessSystemCode: string
  category: string
  applicationType: string
  bizType?: string | null
  description?: string | null
  enabled: boolean
  currentVersionId?: string | null
  currentVersionNo?: number | null
  createdAt: string
  updatedAt?: string | null
}

export interface WorkflowApplicationQuery extends PagedRequest {
  businessSystemCode?: string
  applicationType?: string
  category?: string
  enabled?: boolean | null
  keyword?: string
}

export interface SaveWorkflowApplicationInput {
  id?: string | null
  applicationCode: string
  applicationName: string
  businessSystemCode: string
  category: string
  applicationType: string
  bizType?: string | null
  description?: string | null
  enabled: boolean
}

export interface WorkflowSchemaChange {
  severity: string
  code: string
  subject: string
  message: string
}

export interface WorkflowSchemaCompatibility {
  hasPublishedVersion: boolean
  hasBreakingChanges: boolean
  changes: WorkflowSchemaChange[]
}

export interface ValidateWorkflowApplicationResult {
  revision: number
  contractVersion?: string | null
  checksum: string
  compatibility: WorkflowSchemaCompatibility
}

export interface PublishWorkflowApplicationResult {
  versionId: string
  versionNo: number
  checksum: string
}

export interface WorkflowApplicationVersion {
  id: string
  applicationId: string
  versionNo: number
  schemaVersion: number
  contractVersion?: string | null
  checksum: string
  versionNote?: string | null
  publishedBy: string
  publishedAt: string
}

export interface WorkflowVersionDiffChange {
  domain: string
  changeType: string
  key: string
  severity: string
  description: string
}

export interface WorkflowVersionDiff {
  fromVersionId: string
  fromVersionNo: number
  toVersionId: string
  toVersionNo: number
  changes: WorkflowVersionDiffChange[]
}

export function getApplicationsApi(query: WorkflowApplicationQuery): Promise<PagedResult<WorkflowApplication>> {
  return get('/admin/workflow/applications', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function saveApplicationApi(input: SaveWorkflowApplicationInput): Promise<string> {
  return post('/admin/workflow/applications/save', input)
}

export function validateApplicationApi(id: string, expectedRevision: number, contractVersion?: string): Promise<ValidateWorkflowApplicationResult> {
  return post(`/admin/workflow/applications/${id}/validate`, { expectedRevision, contractVersion: contractVersion || null })
}

export function publishApplicationApi(id: string, input: {
  expectedRevision: number
  contractVersion?: string | null
  versionNote?: string | null
  acknowledgeBreakingChanges: boolean
}): Promise<PublishWorkflowApplicationResult> {
  return post(`/admin/workflow/applications/${id}/publish`, input)
}

export function getApplicationVersionsApi(id: string): Promise<WorkflowApplicationVersion[]> {
  return get(`/admin/workflow/applications/${id}/versions`)
}

export function getApplicationVersionDiffApi(id: string, fromVersionId: string, toVersionId: string): Promise<WorkflowVersionDiff> {
  return get(`/admin/workflow/applications/${id}/versions/diff`, { fromVersionId, toVersionId })
}

// ---------------- 实例监控（V1 遗留 + V2 运行实例） ----------------

export interface WorkflowInstanceRow {
  id: string
  instanceNo: string
  modelCode: string
  modelName: string
  modelVersion: string
  bizType: string
  bizId: string
  title: string
  category: string
  priority: string
  starterId: string
  currentNodeName?: string | null
  status: string
  createdAt: string
  completedAt?: string | null
}

export interface WorkflowInstanceQuery extends PagedRequest {
  status?: string
  category?: string
  bizType?: string
  keyword?: string
}

export function getInstancesApi(query: WorkflowInstanceQuery): Promise<PagedResult<WorkflowInstanceRow>> {
  return get('/admin/workflow/legacy-instances', { ...query, keyword: query.keyword?.trim() || undefined })
}

export function terminateInstanceApi(id: string, comment?: string): Promise<void> {
  return post(`/admin/workflow/instances/${id}/terminate`, { comment: comment || null })
}

// ---------------- 业务单据 → 流程应用路由 ----------------

export interface WorkflowRouteRow {
  id: string
  bizType: string
  organizationId?: string | null
  organizationName?: string | null
  applicationId: string
  applicationCode: string
  applicationName: string
  ruleSchema: unknown
  priority: number
  enabled: boolean
  createdAt: string
  updatedAt?: string | null
}

export interface WorkflowRouteQuery extends PagedRequest {
  bizType?: string
  enabled?: boolean | null
}

export interface SaveWorkflowRouteInput {
  id?: string | null
  bizType: string
  organizationId?: string | null
  applicationId: string
  ruleSchema: unknown
  priority: number
  enabled: boolean
}

export interface WorkflowRouteCandidate {
  routeId: string
  applicationId: string
  applicationCode: string
  priority: number
  matched: boolean
}

export interface ResolveWorkflowRoutePreviewResult {
  selectedRouteId?: string | null
  selectedApplicationId?: string | null
  candidates: WorkflowRouteCandidate[]
}

export function getRoutesApi(query: WorkflowRouteQuery): Promise<PagedResult<WorkflowRouteRow>> {
  return get('/admin/workflow/routes', { ...query, bizType: query.bizType?.trim() || undefined })
}

export function saveRouteApi(input: SaveWorkflowRouteInput): Promise<string> {
  return post('/admin/workflow/routes/save', input)
}

export function deleteRouteApi(id: string): Promise<void> {
  return del(`/admin/workflow/routes/${id}`)
}

export function resolveRoutePreviewApi(input: { bizType: string; organizationId?: string | null; context: unknown }): Promise<ResolveWorkflowRoutePreviewResult> {
  return post('/admin/workflow/routes/resolve-preview', input)
}
