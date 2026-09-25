import { get, post } from '@/utils/request'
import type { PagedRequest, PagedResult } from '@/types/api'

const isMock = import.meta.env.VITE_USE_MOCK === 'true'

export interface WorkflowTaskItem {
  id: string
  taskNo: string
  title: string
  category: 'purchase' | 'reimburse' | 'transfer' | 'permission'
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
  return get<PagedResult<WorkflowTaskItem>>('/admin/erp/workflow/tasks', params as Record<string, unknown>)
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
  return post<void>('/admin/erp/workflow/tasks/approve', data)
}
