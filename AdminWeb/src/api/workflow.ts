import { get, post } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

export interface WorkflowTaskItem {
  id: string
  taskNo: string
  title: string
  category: string
  priority: 'low' | 'normal' | 'high' | 'urgent' | 'critical'
  initiatorName: string
  initiatorAvatar?: string
  currentStep: string
  status: 'pending' | 'approved' | 'rejected'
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

function mapTaskToItem(item: WorkflowTaskDto): WorkflowTaskItem {
  const status = item.status === 'pending'
    ? 'pending'
    : item.action === 'reject'
      ? 'rejected'
      : 'approved'
  return {
    id: item.id,
    taskNo: item.taskNo,
    title: item.title,
    category: item.category,
    priority: normalizePriority(item.priority),
    initiatorName: item.starterName || item.starterId,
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
    handledAt: item.completedAt || undefined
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
