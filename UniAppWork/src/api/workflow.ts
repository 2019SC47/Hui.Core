import { API_PATHS } from '@/config';
import { get, post } from '@/utils/request';
import type { PageResult } from '@/api/types';

/** 对齐 Core WorkflowConstants：实例与任务状态、优先级都是服务端字符串枚举。 */
export const WORKFLOW_INSTANCE_STATUS = {
  running: 'running',
  approved: 'approved',
  rejected: 'rejected',
  cancelled: 'cancelled',
  terminated: 'terminated',
} as const;

export const WORKFLOW_TASK_STATUS = {
  pending: 'pending',
  completed: 'completed',
  rejected: 'rejected',
  cancelled: 'cancelled',
} as const;

export const WORKFLOW_PRIORITY = {
  normal: 'normal',
  urgent: 'urgent',
  critical: 'critical',
} as const;

export const WORKFLOW_INSTANCE_STATUS_TEXT: Record<string, string> = {
  [WORKFLOW_INSTANCE_STATUS.running]: '审批中',
  [WORKFLOW_INSTANCE_STATUS.approved]: '已通过',
  [WORKFLOW_INSTANCE_STATUS.rejected]: '已驳回',
  [WORKFLOW_INSTANCE_STATUS.cancelled]: '已撤销',
  [WORKFLOW_INSTANCE_STATUS.terminated]: '已终止',
};

export const WORKFLOW_TASK_STATUS_TEXT: Record<string, string> = {
  [WORKFLOW_TASK_STATUS.pending]: '待处理',
  [WORKFLOW_TASK_STATUS.completed]: '已同意',
  [WORKFLOW_TASK_STATUS.rejected]: '已驳回',
  [WORKFLOW_TASK_STATUS.cancelled]: '已取消',
};

export const WORKFLOW_ACTION_TEXT: Record<string, string> = {
  approve: '同意',
  reject: '驳回',
};

export const WORKFLOW_PRIORITY_TEXT: Record<string, string> = {
  [WORKFLOW_PRIORITY.normal]: '普通',
  [WORKFLOW_PRIORITY.urgent]: '紧急',
  [WORKFLOW_PRIORITY.critical]: '特急',
};

/** my-pending / my-completed 的查询参数；category 即业务类型（bizType）。 */
export interface WorkflowTaskQuery {
  category?: string;
  priority?: string;
  keyword?: string;
}

/** 待办 / 已办任务条目，服务端已内联发起人昵称。 */
export interface WorkflowTask {
  id: string;
  instanceId: string;
  taskNo: string;
  title: string;
  category: string;
  priority: string;
  starterId: string;
  starterName: string;
  starterAvatar?: string;
  currentStep: string;
  status: string;
  /** 已办里本人的动作：approve / reject。 */
  action?: string;
  comment?: string;
  fieldPermissions?: string;
  createdAt: string;
  handledAt?: string;
}

/** 我发起的流程实例条目。 */
export interface WorkflowInstance {
  id: string;
  instanceNo: string;
  modelVersion: number;
  bizType: string;
  bizId: string;
  title: string;
  category: string;
  priority: string;
  starterId: string;
  starterName: string;
  starterAvatar?: string;
  currentNodeId?: string;
  currentNodeName?: string;
  status: string;
  createdAt: string;
  completedAt?: string;
}

/** 实例详情里节点任务的办理人视图。 */
export interface WorkflowInstanceTaskActor {
  userId: string;
  userName?: string;
  status: string;
  action?: string;
  comment?: string;
  handledAt?: string;
}

/** 实例详情的节点任务视图。 */
export interface WorkflowInstanceTask {
  id: string;
  taskName: string;
  /** any：任一办理人通过即可；all：全部通过。 */
  approvalMode: string;
  status: string;
  createdAt: string;
  completedAt?: string;
  actors: WorkflowInstanceTaskActor[];
}

/** GET /workflow/instances/{id} 的详情视图。 */
export interface WorkflowInstanceView {
  id: string;
  instanceNo: string;
  title: string;
  status: string;
  bizType: string;
  bizId: string;
  starterId: string;
  starterName?: string;
  startedAt: string;
  completedAt?: string;
  tasks: WorkflowInstanceTask[];
}

/** 时间线条目，服务端按 Sequence 升序下发。 */
export interface WorkflowTimelineItem {
  sequence: number;
  eventType: string;
  nodeKey?: string;
  operatorUserId?: string;
  operatorName?: string;
  description: string;
  comment?: string;
  occurredAt: string;
}

export function listMyPendingTasks(
  query: WorkflowTaskQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<WorkflowTask>> {
  return get<PageResult<WorkflowTask>>(API_PATHS.workflow.myPending, {
    pageIndex,
    pageSize,
    ...query,
  });
}

export function listMyCompletedTasks(
  query: WorkflowTaskQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<WorkflowTask>> {
  return get<PageResult<WorkflowTask>>(API_PATHS.workflow.myCompleted, {
    pageIndex,
    pageSize,
    ...query,
  });
}

export function listMyInitiatedInstances(
  query: WorkflowTaskQuery,
  pageIndex: number,
  pageSize: number
): Promise<PageResult<WorkflowInstance>> {
  return get<PageResult<WorkflowInstance>>(API_PATHS.workflow.myInitiated, {
    pageIndex,
    pageSize,
    ...query,
  });
}

export function getWorkflowInstance(id: string): Promise<WorkflowInstanceView> {
  return get<WorkflowInstanceView>(API_PATHS.workflow.instance(id));
}

export function getWorkflowTimeline(id: string): Promise<WorkflowTimelineItem[]> {
  return get<WorkflowTimelineItem[]>(API_PATHS.workflow.timeline(id));
}

/** 审批意见可空；成功无响应体。 */
export function approveWorkflowTask(taskId: string, comment?: string): Promise<void> {
  return post<void>(API_PATHS.workflow.approveTask(taskId), comment ? { comment } : undefined);
}

export function rejectWorkflowTask(taskId: string, comment?: string): Promise<void> {
  return post<void>(API_PATHS.workflow.rejectTask(taskId), comment ? { comment } : undefined);
}

/** 仅发起人可撤销，可附撤销理由；成功无响应体。 */
export function cancelWorkflowInstance(instanceId: string, comment?: string): Promise<void> {
  return post<void>(API_PATHS.workflow.cancelInstance(instanceId), comment ? { comment } : undefined);
}
