import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

export const WORK_ITEM_ACTION_CODES = {
  claim: 'workitem.claim',
  release: 'workitem.release',
  workflowTaskOpen: 'workflow.task.open',
  workflowApprove: 'workflow.approve',
  workflowReject: 'workflow.reject',
  oaTaskComplete: 'oa.task.complete',
  erpPurchaseRequestOpen: 'erp.purchase.request.open',
} as const;

export interface WorkItemQuery {
  source?: string;
  kind?: string;
  businessSystemCode?: string;
  claimState?: 'unclaimed' | 'mine';
  keyword?: string;
}

export interface WorkItemAction {
  code: string;
  label: string;
  behavior: 'command' | 'navigate' | string;
  isPrimary: boolean;
  requiredPermissionCode?: string;
  eligible: boolean;
  enabled: boolean;
  requiresClaim: boolean;
  disabledReason?: string;
}

export interface WorkItem {
  id: string;
  source: string;
  sourceItemId: string;
  kind: string;
  businessSystemCode: string;
  requiredPermissionCode?: string;
  bizType: string;
  bizId: string;
  contextType?: string;
  contextId?: string;
  contextCode?: string;
  contextName?: string;
  title: string;
  summary?: string;
  actionLabel: string;
  actions: WorkItemAction[];
  priority: string;
  revision?: number;
  assignmentType?: string;
  handleMode?: string;
  isClaimed: boolean;
  claimedByMe: boolean;
  canClaim: boolean;
  canRelease: boolean;
  claimedAt?: string;
  dueAt?: string;
  createdAt: string;
  isOverdue: boolean;
}

export interface WorkItemSummary {
  totalCount: number;
  overdueCount: number;
  kinds: Array<{ kind: string; count: number }>;
}

export interface WorkItemClaimState {
  id: string;
  isClaimed: boolean;
  claimedByMe: boolean;
  claimedAt?: string;
}

export function listPendingWorkItems(
  query: WorkItemQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<WorkItem>> {
  return get<PageResult<WorkItem>>(API_PATHS.workItems.pending, {
    pageIndex,
    pageSize,
    ...query,
  });
}

export function getWorkItemSummary(query: WorkItemQuery = {}): Promise<WorkItemSummary> {
  return get<WorkItemSummary>(API_PATHS.workItems.summary, { ...query });
}

export function claimWorkItem(id: string): Promise<WorkItemClaimState> {
  return post<WorkItemClaimState>(API_PATHS.workItems.claim(id));
}

export function releaseWorkItem(id: string): Promise<WorkItemClaimState> {
  return post<WorkItemClaimState>(API_PATHS.workItems.release(id));
}

export function completeOaTask(item: WorkItem, commandId: string): Promise<void> {
  if (item.source !== 'oa-task' || !item.contextId || item.revision == null) {
    return Promise.reject(new Error('当前待办缺少完成任务所需上下文'));
  }
  return post<void>(`/api/v1/oa/projects/${item.contextId}/tasks/${item.sourceItemId}/complete`, {
    commandId,
    expectedRevision: item.revision,
  });
}
