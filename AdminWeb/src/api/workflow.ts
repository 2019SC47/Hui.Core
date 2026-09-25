import { get, post } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

export interface WorkflowTaskItem {
  id: string
  taskNo: string
  title: string
  category: string
  priority: 'normal' | 'urgent' | 'critical'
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

export interface WorkflowModelItem {
  id: string
  modelCode: string
  modelName: string
  category: string
  refFormCode?: string | null
  version: string
  isPublished: boolean
  isActive: boolean
  graphData: Record<string, unknown>
  publishedGraphData?: Record<string, unknown> | null
  globalConfig?: Record<string, unknown> | null
  createdAt: string
  updatedAt?: string | null
  publishedAt?: string | null
}

export interface SaveWorkflowModelDraftInput {
  id?: string | null
  modelCode: string
  modelName: string
  category: string
  refFormCode?: string | null
  graphData: Record<string, unknown>
  globalConfig?: Record<string, unknown> | null
  isActive: boolean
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

let mockTasks: WorkflowTaskItem[] = [
  {
    id: 'wf-1',
    taskNo: 'WF-202609-001',
    title: '特种船舶甲板高强钢管物料集中采购申请',
    category: 'purchase',
    priority: 'critical',
    initiatorName: '李工 (材料部)',
    currentStep: '技术总监审批',
    status: 'pending',
    createdAt: '2026-09-25 10:15:00',
    remark: '涉及国庆前备料保障工程，急需核准采购'
  },
  {
    id: 'wf-2',
    taskNo: 'WF-202609-002',
    title: '上海研发中心第3季度差旅与学术参会报销',
    category: 'reimburse',
    priority: 'normal',
    initiatorName: '张敏 (研发部)',
    currentStep: '财务复核',
    status: 'pending',
    createdAt: '2026-09-25 11:30:00',
    remark: '差旅单据已在线上全部验真上传'
  },
  {
    id: 'wf-3',
    taskNo: 'WF-202609-003',
    title: '生产车间3号激光数控切割机跨基地调拨',
    category: 'transfer',
    priority: 'urgent',
    initiatorName: '王主管 (装备处)',
    currentStep: '资产管理员审批',
    status: 'pending',
    createdAt: '2026-09-25 13:00:00',
    remark: '调往深圳数字智能运营事业群支持工期'
  },
  {
    id: 'wf-4',
    taskNo: 'WF-202609-004',
    title: '生产环境 PostgreSQL 读写分离集群只读账号开通',
    category: 'permission',
    priority: 'normal',
    initiatorName: '开发测试员',
    currentStep: '已归档',
    status: 'approved',
    createdAt: '2026-09-24 15:00:00',
    handledAt: '2026-09-24 16:30:00',
    remark: '系统管理员已审批通过并绑定权限'
  }
]

export async function getWorkflowTasksApi(params: WorkflowQueryRequest): Promise<PagedResult<WorkflowTaskItem>> {
  if (isMock) {
    let list = [...mockTasks]
    if (params.tab === 'todo') {
      list = list.filter(t => t.status === 'pending')
    } else if (params.tab === 'done') {
      list = list.filter(t => t.status !== 'pending')
    }
    if (params.category) {
      list = list.filter(t => t.category === params.category)
    }
    if (params.priority) {
      list = list.filter(t => t.priority === params.priority)
    }
    if (params.keyword) {
      const kw = params.keyword.toLowerCase()
      list = list.filter(t => t.title.toLowerCase().includes(kw) || t.taskNo.toLowerCase().includes(kw) || t.initiatorName.includes(kw))
    }
    const pageIndex = params.pageIndex || 1
    const pageSize = params.pageSize || 20
    const start = (pageIndex - 1) * pageSize
    return Promise.resolve({
      totalCount: list.length,
      pageIndex,
      pageSize,
      items: list.slice(start, start + pageSize)
    })
  }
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
  if (isMock) {
    const item = mockTasks.find(t => t.id === data.taskId)
    if (item) {
      item.status = data.action === 'approve' ? 'approved' : 'rejected'
      item.currentStep = '审批流程已完成'
      item.handledAt = new Date().toISOString()
      item.remark = `${item.remark || ''} [审批意见: ${data.comment}]`
    }
    return Promise.resolve()
  }
  const url = data.action === 'approve'
    ? `/workflow/tasks/${data.taskId}/approve`
    : `/workflow/tasks/${data.taskId}/reject`
  return post<void>(url, { comment: data.comment })
}

export async function getWorkflowModelsApi(params: {
  pageIndex?: number
  pageSize?: number
  keyword?: string
  category?: string
} = {}): Promise<PagedResult<WorkflowModelItem>> {
  return get<PagedResult<WorkflowModelItem>>('/admin/workflow/models', params)
}

export async function getWorkflowModelApi(id: string): Promise<WorkflowModelItem> {
  return get<WorkflowModelItem>(`/admin/workflow/models/${id}`)
}

export async function saveWorkflowModelDraftApi(data: SaveWorkflowModelDraftInput): Promise<string> {
  return post<string>('/admin/workflow/models/draft', data)
}

export async function publishWorkflowModelApi(id: string): Promise<{ version: string }> {
  return post<{ version: string }>(`/admin/workflow/models/${id}/publish`)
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

function normalizePriority(value: string): 'normal' | 'urgent' | 'critical' {
  return value === 'urgent' || value === 'critical' ? value : 'normal'
}

function getInstanceStatusLabel(status: string): string {
  if (status === 'approved') return '已完成'
  if (status === 'rejected') return '已驳回'
  if (status === 'cancelled') return '已终止'
  return '审批中'
}
