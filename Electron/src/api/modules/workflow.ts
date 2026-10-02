import http from '@/api/http';

import type { PageResult } from '@/types/api';
import type {
  HandleWorkflowTaskInput,
  WorkflowInstanceView,
  WorkflowTaskDto,
  WorkflowTaskQuery,
  WorkflowTimelineItem,
} from '@/types/workflow';

/**
 * 对齐 Core/modules/Workflow 用户端 Controller（/api/v1/workflow）
 * 仅个人待办、流程流转与审批动作，不调用任何 /admin 接口
 */

export async function getMyPending(
  input: WorkflowTaskQuery = {},
): Promise<PageResult<WorkflowTaskDto>> {
  return await http.get<PageResult<WorkflowTaskDto>, PageResult<WorkflowTaskDto>>(
    '/v1/workflow/tasks/my-pending',
    { params: input },
  );
}

export async function getInstance(id: string): Promise<WorkflowInstanceView> {
  return await http.get<WorkflowInstanceView, WorkflowInstanceView>(
    `/v1/workflow/instances/${id}`,
  );
}

export async function getTimeline(id: string): Promise<WorkflowTimelineItem[]> {
  return await http.get<WorkflowTimelineItem[], WorkflowTimelineItem[]>(
    `/v1/workflow/instances/${id}/timeline`,
  );
}

export async function approveTask(id: string, input: HandleWorkflowTaskInput = {}): Promise<void> {
  await http.post<HandleWorkflowTaskInput, void>(`/v1/workflow/tasks/${id}/approve`, input);
}

export async function rejectTask(id: string, input: HandleWorkflowTaskInput = {}): Promise<void> {
  await http.post<HandleWorkflowTaskInput, void>(`/v1/workflow/tasks/${id}/reject`, input);
}
