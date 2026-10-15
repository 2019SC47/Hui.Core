import { get, post } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

export interface WorkItemQuery extends PagedRequest {
  source?: string
  kind?: string
  businessSystemCode?: string
  claimState?: 'unclaimed' | 'mine'
  keyword?: string
}

export const WORK_ITEM_ACTION_CODES = {
  claim: 'workitem.claim',
  release: 'workitem.release',
  workflowTaskOpen: 'workflow.task.open',
  workflowApprove: 'workflow.approve',
  workflowReject: 'workflow.reject',
  workflowReturnedFormOpen: 'workflow.returned-form.open',
  oaTaskComplete: 'oa.task.complete',
  erpPurchaseRequestOpen: 'erp.purchase.request.open'
} as const

export interface WorkItemAction {
  code: string
  label: string
  behavior: 'command' | 'navigate' | string
  isPrimary: boolean
  requiredPermissionCode?: string | null
  eligible: boolean
  enabled: boolean
  requiresClaim: boolean
  disabledReason?: string | null
}

export interface WorkItemItem {
  id: string
  source: 'workflow' | 'oa-task' | string
  sourceItemId: string
  kind: 'approval' | 'task' | 'confirmation' | string
  businessSystemCode: string
  requiredPermissionCode?: string | null
  bizType: string
  bizId: string
  contextType?: string | null
  contextId?: string | null
  contextCode?: string | null
  contextName?: string | null
  title: string
  summary?: string | null
  actionLabel: string
  actions: WorkItemAction[]
  priority: string
  revision?: number | null
  assignmentType?: string | null
  handleMode?: string | null
  isClaimed: boolean
  claimedByMe: boolean
  canClaim: boolean
  canRelease: boolean
  claimedAt?: string | null
  dueAt?: string | null
  createdAt: string
  isOverdue: boolean
}

export interface WorkItemClaimState {
  id: string
  isClaimed: boolean
  claimedByMe: boolean
  claimedAt?: string | null
}

export interface WorkItemSummary {
  totalCount: number
  overdueCount: number
  kinds: Array<{ kind: string; count: number }>
}

export function getPendingWorkItemsApi(params: WorkItemQuery): Promise<PagedResult<WorkItemItem>> {
  return get<PagedResult<WorkItemItem>>('/work-items/pending', { ...params })
}

export function getWorkItemSummaryApi(params: Omit<WorkItemQuery, 'pageIndex' | 'pageSize'> = {}): Promise<WorkItemSummary> {
  return get<WorkItemSummary>('/work-items/summary', { ...params })
}

export function claimWorkItemApi(id: string): Promise<WorkItemClaimState> {
  return post<WorkItemClaimState>(`/work-items/${id}/claim`)
}

export function releaseWorkItemApi(id: string): Promise<WorkItemClaimState> {
  return post<WorkItemClaimState>(`/work-items/${id}/release`)
}

export function completeOaWorkItemApi(item: WorkItemItem, commandId: string): Promise<void> {
  if (item.source !== 'oa-task' || !item.contextId || item.revision == null) {
    return Promise.reject(new Error('当前工作项缺少任务完成所需上下文'))
  }
  return post<void>(`/oa/projects/${item.contextId}/tasks/${item.sourceItemId}/complete`, {
    commandId,
    expectedRevision: item.revision
  })
}
