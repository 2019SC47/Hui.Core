import type { PageRequest } from '@/types/api';

/** 对齐 Core/modules/Workflow 用户端 DTO（/api/v1/workflow） */

export interface WorkflowTaskQuery extends PageRequest {
  category?: string;
  priority?: string;
  keyword?: string;
}

export interface WorkflowTaskDto {
  id: string;
  instanceId: string;
  taskNo: string;
  title: string;
  category: string;
  priority: string;
  starterId: string;
  starterName: string;
  starterAvatar: string | null;
  currentStep: string;
  status: string;
  action: string | null;
  comment: string | null;
  fieldPermissions: string | null;
  createdAt: string;
  handledAt: string | null;
}

export interface WorkflowInstanceTaskActorView {
  userId: string;
  userName: string | null;
  status: string;
  action: string | null;
  comment: string | null;
  handledAt: string | null;
}

export interface WorkflowInstanceTaskView {
  id: string;
  taskName: string;
  approvalMode: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
  actors: WorkflowInstanceTaskActorView[];
}

export interface WorkflowInstanceView {
  id: string;
  instanceNo: string;
  title: string;
  status: string;
  bizType: string;
  bizId: string;
  starterName: string | null;
  startedAt: string;
  completedAt: string | null;
  tasks: WorkflowInstanceTaskView[];
}

export interface WorkflowTimelineItem {
  sequence: number;
  eventType: string;
  nodeKey: string | null;
  operatorUserId: string | null;
  operatorName: string | null;
  description: string;
  comment: string | null;
  occurredAt: string;
}

export interface HandleWorkflowTaskInput {
  comment?: string | null;
}

/** 对齐 Core WorkflowPriorities */
export const WorkflowPriorities = {
  Normal: 'normal',
  Urgent: 'urgent',
  Critical: 'critical',
} as const;

/** 对齐 Core WorkflowInstanceStatuses */
export const WorkflowInstanceStatuses = {
  Running: 'running',
  Approved: 'approved',
  Rejected: 'rejected',
  Cancelled: 'cancelled',
  Terminated: 'terminated',
} as const;

/** OA 业务类型（Core OaWorkflowBizTypes）到中文标签 */
export const WorkflowCategoryLabels: Record<string, string> = {
  'oa.leave': '请假',
  'oa.trip': '出差',
  'oa.expense': '报销',
  'oa.overtime': '加班',
  'oa.seal': '用印',
  'oa.supply': '用品申请',
  'oa.certificate-loan': '证件借用',
  'oa.asset-loan': '资产借用',
  'oa.vehicle': '用车',
};
