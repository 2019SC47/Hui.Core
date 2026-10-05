import {
  WORKFLOW_INSTANCE_STATUS,
  WORKFLOW_TASK_STATUS,
  WORKFLOW_TASK_STATUS_TEXT,
  type WorkflowInstanceTask,
  type WorkflowInstanceView,
} from '@/api/workflow';
import type { FlowDiagramEdge, FlowDiagramModel, FlowDiagramNode } from '@/components/flow-diagram/flow-diagram.vue';

export function workflowTaskStatusText(status: string): string {
  return WORKFLOW_TASK_STATUS_TEXT[status] ?? status;
}

/** 任务节点状态归一为流程图配色：passed / rejected / current / idle。 */
export function taskFlowState(task: WorkflowInstanceTask, instanceRunning: boolean): string {
  switch (task.status) {
    case WORKFLOW_TASK_STATUS.completed:
      return 'passed';
    case WORKFLOW_TASK_STATUS.rejected:
      return 'rejected';
    case WORKFLOW_TASK_STATUS.pending:
      return instanceRunning ? 'current' : 'idle';
    default:
      return 'idle';
  }
}

/** 连线沿用上一节点状态：走完的路是实色，没走完的是灰虚线。 */
function segmentState(source: string): string {
  return source === 'passed' ? 'passed' : source === 'rejected' ? 'rejected' : 'idle';
}

export function actorCommentOf(task: WorkflowInstanceTask): string {
  return (
    task.actors
      .map((actor) => actor.comment?.trim())
      .filter((comment): comment is string => Boolean(comment))
      .at(-1) ?? ''
  );
}

/** 流程实例视图 → 流程图组件模型：发起 → 审批节点 → 办结。 */
export function buildFlowModel(view: WorkflowInstanceView): FlowDiagramModel {
  const nodes: FlowDiagramNode[] = [
    {
      key: 'start',
      kind: 'start',
      name: view.starterName || '发起人',
      sub: `发起 · ${view.startedAt.slice(0, 16).replace('T', ' ')}`,
      state: 'start',
    },
  ];
  for (const task of view.tasks) {
    const actorsText = task.actors.map((actor) => actor.userName || '办理人').join('、');
    nodes.push({
      key: `task-${task.id}`,
      kind: 'task',
      name: task.taskName,
      sub: workflowTaskStatusText(task.status),
      state: taskFlowState(task, view.status === WORKFLOW_INSTANCE_STATUS.running),
      actorsText: actorsText ? `办理人：${actorsText}` : undefined,
      comment: actorCommentOf(task) || undefined,
    });
  }

  let endState = 'idle';
  let endName = '待办结';
  switch (view.status) {
    case WORKFLOW_INSTANCE_STATUS.approved:
      endState = 'passed';
      endName = '流程办结';
      break;
    case WORKFLOW_INSTANCE_STATUS.rejected:
      endState = 'rejected';
      endName = '已驳回';
      break;
    case WORKFLOW_INSTANCE_STATUS.cancelled:
      endName = '已撤销';
      break;
    case WORKFLOW_INSTANCE_STATUS.terminated:
      endName = '已终止';
      break;
  }
  nodes.push({
    key: 'end',
    kind: 'end',
    name: endName,
    sub: view.completedAt ? view.completedAt.slice(0, 16).replace('T', ' ') : undefined,
    state: endState,
  });

  const edges: FlowDiagramEdge[] = [];
  for (let index = 1; index < nodes.length; index += 1) {
    edges.push({
      from: nodes[index - 1].key,
      to: nodes[index].key,
      state: index === 1 ? 'passed' : segmentState(nodes[index - 1].state),
    });
  }
  return { nodes, edges };
}
