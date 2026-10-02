<template>
  <view class="detail">
    <state-block :state="state" :error-text="errorText" @retry="loadAll">
      <view class="body">
        <view class="head">
          <view class="head__title-row">
            <text class="head__title">{{ detail?.title }}</text>
            <text class="hui-chip" :class="statusChip">{{ statusText }}</text>
          </view>
          <text class="head__no">{{ detail?.instanceNo }}</text>
          <view class="head__meta">
            <text class="head__meta-item">发起人：{{ detail?.starterName || '—' }}</text>
            <text class="head__meta-item">发起于：{{ formatTime(detail?.startedAt) }}</text>
            <text v-if="detail?.completedAt" class="head__meta-item">
              办结于：{{ formatTime(detail.completedAt) }}
            </text>
          </view>
        </view>

        <view class="section">
          <text class="section__title">审批节点</text>
          <view
            v-for="task in detail?.tasks ?? []"
            :key="task.id"
            class="node hui-row-line"
          >
            <view class="node__head">
              <text class="node__name">{{ task.taskName }}</text>
              <text class="hui-chip" :class="taskChipClass(task.status)">
                {{ taskStatusText(task.status) }}
              </text>
            </view>
            <view v-for="actor in task.actors" :key="actor.userId" class="actor">
              <user-avatar
                :user-id="actor.userId"
                :name="actor.userName || ''"
                :size="36"
              />
              <text class="actor__name">{{ actor.userName || '办理人' }}</text>
              <text
                v-if="actor.action"
                class="hui-chip"
                :class="actor.action === 'reject' ? 'is-top' : 'is-on'"
              >
                {{ actor.action === 'reject' ? '驳回' : '同意' }}
              </text>
              <text v-if="actor.comment" class="actor__comment hui-ellipsis">
                {{ actor.comment }}
              </text>
            </view>
          </view>
        </view>

        <view class="section">
          <text class="section__title">流程轨迹</text>
          <view v-for="item in timeline" :key="item.sequence" class="trace">
            <view class="trace__dot" :class="{ 'is-active': !!item.operatorUserId }" />
            <view class="trace__body">
              <view class="trace__row">
                <text class="trace__desc">{{ item.description }}</text>
                <text class="trace__time">{{ timeAgo(item.occurredAt) }}</text>
              </view>
              <text v-if="item.comment" class="trace__comment">{{ item.comment }}</text>
            </view>
          </view>
        </view>
      </view>
    </state-block>

    <view v-if="myPendingTaskId || canCancel" class="bar">
      <button
        v-if="myPendingTaskId"
        class="bar__btn bar__btn--secondary"
        hover-class="hui-press"
        :disabled="acting"
        @tap="reject"
      >
        驳回
      </button>
      <button
        v-if="myPendingTaskId"
        class="bar__btn bar__btn--primary"
        hover-class="hui-press-dark"
        :disabled="acting"
        @tap="approve"
      >
        同意
      </button>
      <button
        v-if="!myPendingTaskId && canCancel"
        class="bar__btn bar__btn--danger"
        hover-class="hui-press"
        :disabled="acting"
        @tap="cancel"
      >
        撤销申请
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import userAvatar from '@/components/user-avatar/user-avatar.vue';
import { formatTime, timeAgo } from '@/utils/format';
import { showToast, toastError, showConfirm, promptText } from '@/utils/ui';
import { currentUserId } from '@/utils/auth-guard';
import { ApiError } from '@/api/types';
import {
  approveWorkflowTask,
  cancelWorkflowInstance,
  getWorkflowInstance,
  getWorkflowTimeline,
  rejectWorkflowTask,
  WORKFLOW_INSTANCE_STATUS,
  WORKFLOW_INSTANCE_STATUS_TEXT,
  WORKFLOW_TASK_STATUS,
  WORKFLOW_TASK_STATUS_TEXT,
  type WorkflowInstanceView,
  type WorkflowTimelineItem,
} from '@/api/workflow';

const instanceId = ref('');

const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const acting = ref(false);

const detail = ref<WorkflowInstanceView | null>(null);
const timeline = ref<WorkflowTimelineItem[]>([]);

const statusText = computed(() =>
  detail.value ? WORKFLOW_INSTANCE_STATUS_TEXT[detail.value.status] ?? detail.value.status : ''
);

const statusChip = computed(() => {
  switch (detail.value?.status) {
    case WORKFLOW_INSTANCE_STATUS.running:
      return 'is-accent';
    case WORKFLOW_INSTANCE_STATUS.approved:
      return 'is-on';
    case WORKFLOW_INSTANCE_STATUS.rejected:
      return 'is-top';
    default:
      return 'is-outline';
  }
});

function taskStatusText(status: string): string {
  return WORKFLOW_TASK_STATUS_TEXT[status] ?? status;
}

function taskChipClass(status: string): string {
  if (status === WORKFLOW_TASK_STATUS.rejected) {
    return 'is-top';
  }
  if (status === WORKFLOW_TASK_STATUS.completed) {
    return 'is-on';
  }
  if (status === WORKFLOW_TASK_STATUS.pending) {
    return 'is-accent';
  }
  return 'is-outline';
}

/**
 * 详情接口不下发「我在哪一关」：按节点任务的办理人列表里找到本人待处理的那一关，
 * 审批动作直接提交它的任务 Id。
 */
/**
 * 撤销入口按服务端口径判定：详情视图带 starterId，发起人且流程仍在跑才显示。
 * 审批动作仍按节点任务办理人列表定位本人待处理任务。
 */
const canCancel = computed(
  () =>
    detail.value?.status === WORKFLOW_INSTANCE_STATUS.running &&
    detail.value.starterId === currentUserId()
);

const myPendingTaskId = computed(() => {
  const userId = currentUserId();
  if (!userId || detail.value?.status !== WORKFLOW_INSTANCE_STATUS.running) {
    return '';
  }

  const task = detail.value.tasks.find(
    (item) =>
      item.status === WORKFLOW_TASK_STATUS.pending &&
      item.actors.some((actor) => actor.userId === userId)
  );
  return task?.id ?? '';
});

async function loadAll(): Promise<void> {
  state.value = 'loading';
  try {
    const [view, trace] = await Promise.all([
      getWorkflowInstance(instanceId.value),
      getWorkflowTimeline(instanceId.value).catch(() => []),
    ]);
    detail.value = view;
    timeline.value = trace;
    state.value = 'ready';
  } catch (error) {
    // 详情不存在（已删除或无权查看）时走 404 兜底页，不留白屏。
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function handleAction(action: 'approve' | 'reject'): Promise<void> {
  const taskId = myPendingTaskId.value;
  if (!taskId || acting.value) {
    return;
  }

  const comment = await promptText(
    action === 'approve' ? '同意审批' : '驳回审批',
    '审批意见（可选）'
  );
  if (comment === null) {
    return;
  }

  acting.value = true;
  try {
    if (action === 'approve') {
      await approveWorkflowTask(taskId, comment || undefined);
      showToast('已同意', 'success');
    } else {
      await rejectWorkflowTask(taskId, comment || undefined);
      showToast('已驳回', 'success');
    }
    await loadAll();
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    acting.value = false;
  }
}

const approve = () => handleAction('approve');
const reject = () => handleAction('reject');

async function cancel(): Promise<void> {
  if (!canCancel.value || acting.value) {
    return;
  }
  if (!(await showConfirm('撤销后流程立即终止，且不可恢复。确定撤销这条申请吗？'))) {
    return;
  }
  const comment = await promptText('撤销申请', '撤销原因（可选）');
  if (comment === null) {
    return;
  }

  acting.value = true;
  try {
    await cancelWorkflowInstance(instanceId.value, comment || undefined);
    showToast('已撤销', 'success');
    await loadAll();
  } catch (error) {
    toastError(error, '撤销失败');
  } finally {
    acting.value = false;
  }
}

onLoad((options) => {
  instanceId.value = String(options?.id ?? '');
  if (!instanceId.value) {
    uni.redirectTo({ url: '/pages/error/404' });
    return;
  }
  void loadAll();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  padding-bottom: calc(180rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.body {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.head {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__no {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: $hui-spacing-xs $hui-spacing-base;
    margin-top: $hui-spacing-sm;
  }

  &__meta-item {
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }
}

.section {
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }
}

.node {
  padding: $hui-spacing-sm 0;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }
}

.actor {
  display: flex;
  align-items: center;
  gap: $hui-spacing-xs;
  margin-top: $hui-spacing-xs;

  &__name {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__comment {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.trace {
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-xs 0;

  &__dot {
    flex-shrink: 0;
    width: 14rpx;
    height: 14rpx;
    margin-top: 14rpx;
    background: $hui-border-color;
    border-radius: 50%;

    &.is-active {
      background: $hui-color-primary;
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    padding-bottom: $hui-spacing-xs;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }
  }

  &__row {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__desc {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__comment {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
  }
}

.bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3;
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__btn {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin: 0;
    font-size: $hui-font-size-md;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &--primary {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }

    &--secondary {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
    }

    &--danger {
      color: $hui-color-danger;
      background: $hui-color-danger-light;
    }

    &[disabled] {
      opacity: 0.6;
    }
  }
}
</style>
