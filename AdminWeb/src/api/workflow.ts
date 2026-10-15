import { get, post } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

export interface WorkflowTaskItem {
  instanceId?: string
  id: string
  taskNo: string
  title: string
  category: string
  priority: 'low' | 'normal' | 'high' | 'urgent' | 'critical'
  initiatorName: string
  initiatorAvatar?: string
  currentStep: string
  status: 'pending' | 'approved' | 'rejected' | 'returned'
  createdAt: string
  handledAt?: string
  remark?: string
}

export interface WorkflowQueryRequest extends PagedRequest {
  tab?: 'todo' | 'applied' | 'done'
  category?: string
  priority?: string
  keyword?: string
}

export interface ApproveTaskInput {
  taskId: string
  action: 'approve' | 'reject' | 'transfer'
  comment: string
}

export interface WorkflowFormApplicationItem {
  id: string
  applicationCode: string
  applicationName: string
  businessSystemCode: string
  category: string
  description?: string | null
  versionNo: number
}

export interface WorkflowFormContext {
  applicationId: string
  applicationVersionId: string
  versionNo: number
  applicationCode: string
  applicationName: string
  dataSchema: Record<string, any>
  formSchema: Record<string, any>
  uiSchema: Record<string, any>
  ruleSchema: Record<string, any>
  settings: Record<string, any>
}

export interface WorkflowFormValidationResult {
  data: Record<string, any>
  fieldStates: Array<{ fieldKey: string; required: boolean; visible: boolean; disabled: boolean }>
}

export interface WorkflowStartResult {
  instanceId: string
  instanceNo: string
  applicationId: string
  applicationVersionId: string
  routeId?: string | null
  pendingTaskId?: string | null
  replayed: boolean
}

export interface WorkflowFormDraftItem {
  id: string
  applicationId: string
  applicationCode: string
  applicationName: string
  businessSystemCode: string
  category: string
  versionNo: number
  revision: number
  isReturned: boolean
  createdAt: string
  updatedAt?: string | null
}

export interface WorkflowInstanceView {
  id: string
  applicationId: string
  applicationType: string
  businessSystemCode: string
  instanceNo: string
  title: string
  status: string
  bizType: string
  bizId: string
  starterId: string
  starterName?: string | null
  startedAt: string
  completedAt?: string | null
  tasks: Array<{
    id: string
    taskType: string
    taskName: string
    approvalMode: string
    status: string
    createdAt: string
    completedAt?: string | null
    actors: Array<{
      userId: string
      userName?: string | null
      status: string
      action?: string | null
      comment?: string | null
      handledAt?: string | null
    }>
  }>
}

export interface WorkflowTimelineItem {
  sequence: number
  eventType: string
  nodeKey?: string | null
  operatorUserId?: string | null
  operatorName?: string | null
  description: string
  comment?: string | null
  occurredAt: string
}

export interface WorkflowFormRecordContext {
  record: {
    id: string
    applicationId: string
    applicationVersionId: string
    versionNo: number
    applicationName: string
    ownerUserId: string
    status: string
    data: Record<string, any>
    revision: number
    workflowInstanceId?: string | null
    createdAt: string
    updatedAt?: string | null
  }
  form: WorkflowFormContext
}

interface WorkflowTaskDto {
  id: string
  instanceId: string
  taskNo: string
  title: string
  category: string
  priority: string
  starterId: string
  starterName: string
  starterAvatar?: string | null
  currentStep: string
  status: string
  action?: string | null
  comment?: string | null
  createdAt: string
  handledAt?: string | null
}

interface WorkflowInstanceDto {
  id: string
  instanceNo: string
  bizType: string
  title: string
  category: string
  priority: string
  starterId: string
  starterName: string
  starterAvatar?: string | null
  currentNodeName?: string | null
  status: string
  createdAt: string
  completedAt?: string | null
}

export async function getWorkflowTasksApi(params: WorkflowQueryRequest): Promise<PagedResult<WorkflowTaskItem>> {
  const query = {
    pageIndex: params.pageIndex,
    pageSize: params.pageSize,
    category: params.category,
    priority: params.priority,
    keyword: params.keyword
  }

  if (params.tab === 'applied') {
    const result = await get<PagedResult<WorkflowInstanceDto>>('/workflow/tasks/my-initiated', query)
    return {
      totalCount: result.totalCount,
      items: result.items.map(mapInstanceToItem)
    }
  }

  const url = params.tab === 'done' ? '/workflow/tasks/my-completed' : '/workflow/tasks/my-pending'
  const result = await get<PagedResult<WorkflowTaskDto>>(url, query)
  return {
    totalCount: result.totalCount,
    items: result.items.map(mapTaskToItem)
  }
}

export async function approveWorkflowTaskApi(data: ApproveTaskInput): Promise<void> {
  const url = data.action === 'approve'
    ? `/workflow/tasks/${data.taskId}/approve`
    : `/workflow/tasks/${data.taskId}/reject`
  return post<void>(url, { comment: data.comment })
}

export function returnWorkflowTaskToStarterApi(taskId: string, comment: string): Promise<void> {
  return post<void>(`/workflow/tasks/${taskId}/return-to-starter`, { comment })
}

export function getWorkflowFormApplicationsApi(params: {
  pageIndex: number
  pageSize: number
  businessSystemCode?: string
  category?: string
  keyword?: string
}): Promise<PagedResult<WorkflowFormApplicationItem>> {
  return get<PagedResult<WorkflowFormApplicationItem>>('/workflow/forms/applications', params)
}

export function getWorkflowFormContextApi(applicationId: string): Promise<WorkflowFormContext> {
  return get<WorkflowFormContext>(`/workflow/forms/applications/${applicationId}/context`)
}

export function validateWorkflowFormApi(
  applicationId: string,
  data: Record<string, any>,
  validateRequired = true
): Promise<WorkflowFormValidationResult> {
  return post<WorkflowFormValidationResult>(`/workflow/forms/applications/${applicationId}/validate`, { data, validateRequired })
}

export function validateWorkflowFormRecordApi(
  recordId: string,
  data: Record<string, any>,
  validateRequired = true
): Promise<WorkflowFormValidationResult> {
  return post<WorkflowFormValidationResult>(`/workflow/forms/records/${recordId}/validate`, { data, validateRequired })
}

export function saveWorkflowFormRecordApi(applicationId: string, input: {
  id?: string
  expectedRevision: number
  data: Record<string, any>
}): Promise<string> {
  return post<string>(`/workflow/forms/applications/${applicationId}/records/save`, input)
}

export function getWorkflowFormDraftsApi(params: {
  pageIndex: number
  pageSize: number
  businessSystemCode?: string
  keyword?: string
}): Promise<PagedResult<WorkflowFormDraftItem>> {
  return get<PagedResult<WorkflowFormDraftItem>>('/workflow/forms/records/my-drafts', params)
}

export function getWorkflowFormRecordContextApi(recordId: string): Promise<WorkflowFormRecordContext> {
  return get<WorkflowFormRecordContext>(`/workflow/forms/records/${recordId}/context`)
}

export function cancelWorkflowFormDraftApi(recordId: string, expectedRevision: number): Promise<void> {
  return post<void>(`/workflow/forms/records/${recordId}/cancel`, { expectedRevision })
}

export function submitWorkflowFormRecordApi(recordId: string, input: {
  commandId: string
  expectedRevision: number
}): Promise<WorkflowStartResult> {
  return post<WorkflowStartResult>(`/workflow/forms/records/${recordId}/submit`, input)
}

export function resubmitWorkflowFormRecordApi(recordId: string, expectedRevision: number): Promise<WorkflowStartResult> {
  return post<WorkflowStartResult>(`/workflow/forms/records/${recordId}/resubmit`, { expectedRevision })
}

export function getWorkflowInstanceApi(instanceId: string): Promise<WorkflowInstanceView> {
  return get<WorkflowInstanceView>(`/workflow/instances/${instanceId}`)
}

export function getWorkflowTimelineApi(instanceId: string): Promise<WorkflowTimelineItem[]> {
  return get<WorkflowTimelineItem[]>(`/workflow/instances/${instanceId}/timeline`)
}

export function cancelWorkflowInstanceApi(instanceId: string, comment?: string): Promise<void> {
  return post<void>(`/workflow/instances/${instanceId}/cancel`, { comment })
}

export function getWorkflowRecordContextApi(recordId: string): Promise<WorkflowFormRecordContext> {
  return get<WorkflowFormRecordContext>(`/workflow/forms/records/${recordId}/workflow-context`)
}

function mapTaskToItem(item: WorkflowTaskDto): WorkflowTaskItem {
  const status = item.status === 'pending'
    ? 'pending'
    : item.action === 'reject'
      ? 'rejected'
      : item.action === 'returnToStarter'
        ? 'returned'
      : 'approved'
  return {
    id: item.id,
    taskNo: item.taskNo,
    title: item.title,
    category: item.category,
    priority: normalizePriority(item.priority),
    initiatorName: item.starterName || item.starterId,
    instanceId: item.instanceId,
    initiatorAvatar: item.starterAvatar || undefined,
    currentStep: item.currentStep,
    status,
    createdAt: item.createdAt,
    handledAt: item.handledAt || undefined,
    remark: item.comment || undefined
  }
}

function mapInstanceToItem(item: WorkflowInstanceDto): WorkflowTaskItem {
  return {
    id: item.id,
    taskNo: item.instanceNo,
    title: item.title,
    category: item.bizType || item.category,
    priority: normalizePriority(item.priority),
    initiatorName: item.starterName || item.starterId,
    initiatorAvatar: item.starterAvatar || undefined,
    currentStep: item.currentNodeName || getInstanceStatusLabel(item.status),
    status: item.status === 'running' ? 'approved' : item.status === 'rejected' ? 'rejected' : 'approved',
    createdAt: item.createdAt,
    handledAt: item.completedAt || undefined,
    instanceId: item.id
}
}

function normalizePriority(value: string): 'low' | 'normal' | 'high' | 'urgent' | 'critical' {
  return value === 'low' || value === 'high' || value === 'urgent' || value === 'critical' ? value : 'normal'
}

function getInstanceStatusLabel(status: string): string {
  if (status === 'approved') return '已完成'
  if (status === 'rejected') return '已驳回'
  if (status === 'cancelled') return '已终止'
  return '审批中'
}
