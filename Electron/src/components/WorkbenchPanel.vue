<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';

import * as workflowApi from '@/api/modules/workflow';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { useAuthStore } from '@/stores/auth';
import {
  WorkflowCategoryLabels,
  WorkflowInstanceStatuses,
  WorkflowPriorities,
  type WorkflowInstanceView,
  type WorkflowTaskDto,
  type WorkflowTimelineItem,
} from '@/types/workflow';
import { formatDateTime } from '@/utils/format';

/** 工作台：个人待办 + 选中申请的流程详情与流转记录，主处理动作为「通过」 */

const PAGE_SIZE = 50;

const INSTANCE_STATUS_LABELS: Record<string, string> = {
  [WorkflowInstanceStatuses.Running]: '进行中',
  [WorkflowInstanceStatuses.Approved]: '已通过',
  [WorkflowInstanceStatuses.Rejected]: '已驳回',
  [WorkflowInstanceStatuses.Cancelled]: '已撤销',
  [WorkflowInstanceStatuses.Terminated]: '已终止',
};

const auth = useAuthStore();

const tasks = ref<WorkflowTaskDto[]>([]);
const total = ref(0);
const listLoading = ref(false);
const listError = ref('');

const active = ref<WorkflowTaskDto | null>(null);
const instance = ref<WorkflowInstanceView | null>(null);
const timeline = ref<WorkflowTimelineItem[]>([]);
const detailLoading = ref(false);
const detailError = ref('');

const comment = ref('');
const acting = ref(false);

const identityText = computed(() => `当前账号：${auth.displayName}（@${auth.account || 'user'}）`);

const orderedTimeline = computed(() =>
  [...timeline.value].sort((left, right) => left.sequence - right.sequence),
);

function categoryLabel(value: string): string {
  return WorkflowCategoryLabels[value] ?? value ?? '—';
}

function priorityLabel(value: string): string {
  if (value === WorkflowPriorities.Urgent) return '紧急';
  if (value === WorkflowPriorities.Critical) return '特急';
  return '';
}

function statusLabel(value: string): string {
  return INSTANCE_STATUS_LABELS[value] ?? value;
}

function clearDetail() {
  active.value = null;
  instance.value = null;
  timeline.value = [];
  comment.value = '';
  detailError.value = '';
}

async function loadTasks() {
  listLoading.value = true;
  listError.value = '';
  try {
    const page = await workflowApi.getMyPending({ pageIndex: 1, pageSize: PAGE_SIZE });
    tasks.value = page.items;
    total.value = page.totalCount;
    clearDetail();
  } catch {
    listError.value = '待办加载失败，请稍后重试';
  } finally {
    listLoading.value = false;
  }
}

async function selectTask(task: WorkflowTaskDto) {
  active.value = task;
  instance.value = null;
  timeline.value = [];
  comment.value = '';
  detailError.value = '';
  detailLoading.value = true;
  try {
    const [view, flow] = await Promise.all([
      workflowApi.getInstance(task.instanceId),
      workflowApi.getTimeline(task.instanceId),
    ]);
    instance.value = view;
    timeline.value = flow;
  } catch {
    detailError.value = '申请详情加载失败，请稍后重试';
  } finally {
    detailLoading.value = false;
  }
}

function retryDetail() {
  if (active.value) void selectTask(active.value);
}

async function handle(approve: boolean) {
  const task = active.value;
  if (!task || acting.value) return;
  const text = comment.value.trim();
  if (!approve && !text) {
    ElMessage.warning('驳回前请填写处理意见');
    return;
  }
  try {
    await ElMessageBox.confirm(`确认${approve ? '通过' : '驳回'}「${task.title || '该申请'}」？`, approve ? '通过' : '驳回', {
      type: approve ? 'info' : 'warning',
      confirmButtonText: approve ? '通过' : '驳回',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  acting.value = true;
  try {
    if (approve) {
      await workflowApi.approveTask(task.id, { comment: text || null });
    } else {
      await workflowApi.rejectTask(task.id, { comment: text });
    }
    ElMessage.success(approve ? '已通过' : '已驳回');
    await loadTasks();
  } catch {
    ElMessage.error('操作失败，请稍后重试');
  } finally {
    acting.value = false;
  }
}

onMounted(() => {
  void loadTasks();
});
</script>

<template>
  <div class="workbench">
    <section class="panel list-panel">
      <div class="panel-head">
        <div class="head-text">
          <h3 class="panel-title">待办事项（{{ total }}）</h3>
          <p class="identity">{{ identityText }}</p>
        </div>
        <el-button size="small" :loading="listLoading" @click="loadTasks">刷新</el-button>
      </div>

      <StateLoading v-if="listLoading" :rows="4" />
      <StateError v-else-if="listError" :description="listError" @retry="loadTasks" />
      <StateEmpty v-else-if="!tasks.length" description="暂无待办" />
      <ul v-else class="task-list">
        <li v-for="task in tasks" :key="task.id">
          <button
            type="button"
            class="task-item"
            :class="{ active: active?.id === task.id }"
            @click="selectTask(task)"
          >
            <div class="task-top">
              <span class="task-title ellipsis-1">{{ task.title || '（无标题）' }}</span>
              <span v-if="priorityLabel(task.priority)" class="task-priority">
                {{ priorityLabel(task.priority) }}
              </span>
            </div>
            <div class="task-meta">
              <span class="tag">{{ categoryLabel(task.category) }}</span>
              <span class="ellipsis-1">发起人 {{ task.starterName || '—' }}</span>
            </div>
            <div class="task-meta muted">
              <span class="ellipsis-1">{{ task.currentStep || '—' }}</span>
              <span>{{ formatDateTime(task.createdAt) }}</span>
            </div>
          </button>
        </li>
      </ul>
    </section>

    <section class="panel detail-panel">
      <p v-if="!active" class="detail-hint">选择左侧待办查看申请详情</p>
      <StateLoading v-else-if="detailLoading" :rows="5" />
      <StateError v-else-if="detailError" :description="detailError" @retry="retryDetail" />
      <template v-else-if="instance">
        <h3 class="detail-title">{{ instance.title || active.title }}</h3>

        <div class="meta-row">
          <span class="tag">实例号 {{ instance.instanceNo || '—' }}</span>
          <span class="tag">发起人 {{ instance.starterName || '—' }}</span>
          <span class="tag">{{ categoryLabel(instance.bizType) }}</span>
          <span class="tag">{{ statusLabel(instance.status) }}</span>
          <span class="tag">当前环节 {{ active.currentStep || '—' }}</span>
          <span class="tag">提交 {{ formatDateTime(instance.startedAt) }}</span>
        </div>

        <label class="comment-label" for="workbench-comment">处理意见</label>
        <el-input
          id="workbench-comment"
          v-model="comment"
          type="textarea"
          :rows="3"
          maxlength="500"
          placeholder="通过可留空；驳回必填"
        />

        <div class="actions">
          <el-button type="primary" size="small" :loading="acting" @click="handle(true)">通过</el-button>
          <el-button size="small" :loading="acting" @click="handle(false)">驳回</el-button>
        </div>

        <h4 class="section-title">流转记录</h4>
        <StateEmpty v-if="!orderedTimeline.length" description="暂无流转记录" />
        <ol v-else class="timeline">
          <li
            v-for="(item, index) in orderedTimeline"
            :key="item.sequence"
            class="timeline-item"
            :class="{ last: index === orderedTimeline.length - 1 }"
          >
            <span class="timeline-dot" />
            <div class="timeline-main">
              <p class="timeline-desc">{{ item.description || '—' }}</p>
              <p class="timeline-meta">
                {{ item.operatorName || '系统' }} · {{ formatDateTime(item.occurredAt) }}
              </p>
              <p v-if="item.comment" class="timeline-comment">{{ item.comment }}</p>
            </div>
          </li>
        </ol>
      </template>
    </section>
  </div>
</template>

<style scoped>
.workbench {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 14px;
  align-items: start;
}

.panel {
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
}

.panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.head-text {
  min-width: 0;
}

.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.identity {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.task-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.task-item {
  width: 100%;
  padding: 9px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.task-item:hover {
  background: var(--bg-hover);
}

.task-item.active {
  background: var(--bg-active);
}

.task-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.task-priority {
  flex: none;
  font-size: 11px;
  font-weight: 600;
  color: var(--el-color-danger);
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.task-meta.muted {
  color: var(--text-placeholder);
}

.tag {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 4px;
  background: var(--bg-panel-subtle);
  font-size: 11px;
  color: var(--text-secondary);
  white-space: nowrap;
}

.detail-panel {
  min-height: 320px;
}

.detail-hint {
  margin: 0;
  padding: 60px 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-placeholder);
}

.detail-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0 0;
}

.comment-label {
  display: block;
  margin: 16px 0 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.section-title {
  margin: 18px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.timeline {
  margin: 0;
  padding: 0;
  list-style: none;
}

.timeline-item {
  position: relative;
  padding-left: 18px;
  padding-bottom: 14px;
}

.timeline-item::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 12px;
  bottom: 0;
  width: 1px;
  background: var(--border-line);
}

.timeline-item.last {
  padding-bottom: 0;
}

.timeline-item.last::before {
  display: none;
}

.timeline-dot {
  position: absolute;
  left: 0;
  top: 5px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-primary);
}

.timeline-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-regular);
}

.timeline-meta {
  margin: 3px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.timeline-comment {
  margin: 5px 0 0;
  padding: 6px 9px;
  border-radius: 6px;
  background: var(--bg-panel-subtle);
  font-size: 12px;
  font-style: italic;
  color: var(--text-secondary);
}
</style>
