<template>
  <view class="detail">
    <state-block :state="state" :error-text="errorText" @retry="loadAll" empty-text="该流程实例不存在或无法查看">
      <view class="body" v-if="detail">
        <!-- 单据头：状态 + 标题 + 单号 + 关键时间 -->
        <view class="head">
          <view class="head__status-row">
            <text class="status-chip" :class="statusChip">{{ statusText }}</text>
            <text class="head__no">{{ detail.instanceNo }}</text>
          </view>
          <text class="head__title">{{ detail.title }}</text>
          <view class="head__meta">
            <view class="head__meta-item">
              <text class="head__meta-label">发起人</text>
              <text class="head__meta-value">{{ detail.starterName || '—' }}</text>
            </view>
            <view class="head__meta-item">
              <text class="head__meta-label">发起时间</text>
              <text class="head__meta-value">{{ formatTime(detail.startedAt) }}</text>
            </view>
            <view v-if="detail.completedAt" class="head__meta-item">
              <text class="head__meta-label">办结时间</text>
              <text class="head__meta-value">{{ formatTime(detail.completedAt) }}</text>
            </view>
          </view>
        </view>

        <!-- 流程图：节点框 + 箭头连线 -->
        <view class="section">
          <text class="section__title">审批流程</text>
          <flow-diagram :model="flowModel" />
        </view>

        <!-- 审批记录 -->
        <view class="section">
          <text class="section__title">审批记录</text>
          <view v-if="timeline.length" class="trace">
            <view v-for="item in timeline" :key="item.sequence" class="trace__item">
              <view class="trace__dot" :class="{ 'is-active': !!item.operatorUserId }" />
              <view class="trace__body">
                <view class="trace__row">
                  <text class="trace__desc">{{ item.description }}</text>
                  <text class="trace__time">{{ timeAgo(item.occurredAt) }}</text>
                </view>
                <text v-if="item.comment" class="trace__comment">「{{ item.comment }}」</text>
              </view>
            </view>
          </view>
          <text v-else class="trace__empty">暂无处理记录</text>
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

    <CommentSheet
      :visible="commentSheet.visible"
      :title="commentSheet.title"
      :placeholder="commentSheet.placeholder"
      :confirm-text="commentSheet.confirmText"
      :submitting="acting"
      @confirm="onCommentConfirm"
      @cancel="commentSheet.visible = false"
    />
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import flowDiagram, { type FlowDiagramModel } from '@/components/flow-diagram/flow-diagram.vue';
import userAvatar from '@/components/user-avatar/user-avatar.vue';
import CommentSheet from '@/components/comment-sheet/comment-sheet.vue';
import { formatTime, timeAgo } from '@/utils/format';
import { showToast, toastError, showConfirm, promptText } from '@/utils/ui';
import { currentUserId } from '@/utils/auth-guard';
import { ApiError } from '@/api/types';
import { buildFlowModel } from '@/utils/flow-model';
import {
  approveWorkflowTask,
  cancelWorkflowInstance,
  getWorkflowInstance,
  getWorkflowTimeline,
  rejectWorkflowTask,
  WORKFLOW_INSTANCE_STATUS,
  WORKFLOW_INSTANCE_STATUS_TEXT,
  WORKFLOW_TASK_STATUS,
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
      return 'is-running';
    case WORKFLOW_INSTANCE_STATUS.approved:
      return 'is-approved';
    case WORKFLOW_INSTANCE_STATUS.rejected:
      return 'is-rejected';
    default:
      return 'is-muted';
  }
});

const flowModel = computed<FlowDiagramModel>(() =>
  detail.value ? buildFlowModel(detail.value) : { nodes: [], edges: [] }
);

/**
 * 详情接口不下发「我在哪一关」：按节点任务的办理人列表里找到本人待处理的那一关，
 * 审批动作直接提交它的任务 Id。
 */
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

/** 撤销入口按服务端口径判定：发起人且流程仍在跑。 */
const canCancel = computed(
  () =>
    detail.value?.status === WORKFLOW_INSTANCE_STATUS.running &&
    detail.value.starterId === currentUserId()
);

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

/**
 * 同意 / 驳回 / 撤销理由共用底部弹层：textarea 支持换行与长意见，
 * 提交按钮统一走 acting 防重。
 */
const commentSheet = ref({
  visible: false,
  title: '',
  placeholder: '填写意见（可选）',
  confirmText: '确定',
  action: 'approve' as 'approve' | 'reject' | 'cancel',
});

function openCommentSheet(action: 'approve' | 'reject' | 'cancel'): void {
  if (action !== 'cancel' && !myPendingTaskId.value) {
    return;
  }
  if (action === 'cancel' && !canCancel.value) {
    return;
  }
  commentSheet.value = {
    visible: true,
    title:
      action === 'approve'
        ? '同意审批'
        : action === 'reject'
          ? '驳回审批'
          : '撤销申请',
    placeholder: action === 'cancel' ? '撤销原因（可选）' : '填写意见（可选）',
    confirmText: action === 'approve' ? '同意' : action === 'reject' ? '驳回' : '撤销',
    action,
  };
}

const approve = () => openCommentSheet('approve');
const reject = () => openCommentSheet('reject');

async function onCommentConfirm(comment: string): Promise<void> {
  const action = commentSheet.value.action;
  if (acting.value) {
    return;
  }
  if (action === 'cancel') {
    commentSheet.value.visible = false;
    // 撤销的前置确认在打开弹层前已完成，这里不再重复询问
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
    return;
  }

  const taskId = myPendingTaskId.value;
  if (!taskId) {
    return;
  }
  commentSheet.value.visible = false;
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

async function cancel(): Promise<void> {
  if (!canCancel.value || acting.value) {
    return;
  }
  if (!(await showConfirm('撤销后流程立即终止，且不可恢复。确定撤销这条申请吗？'))) {
    return;
  }
  openCommentSheet('cancel');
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

  /* 单据状态：语义色浅底深字，同页面只出现这一个强调块 */
  .status-chip {
    display: inline-flex;
    align-items: center;
    height: 44rpx;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 1;
    border-radius: $hui-radius-sm;

    &.is-running {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
    }

    &.is-approved {
      color: $hui-color-success;
      background: $hui-color-success-light;
    }

    &.is-rejected {
      color: $hui-color-danger;
      background: $hui-color-danger-light;
    }

    &.is-muted {
      color: $hui-text-color-secondary;
      background: $hui-bg-color-subtle;
    }
  }

  &__no {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__title {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: 36rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: 52rpx;
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: $hui-spacing-sm $hui-spacing-lg;
    margin-top: $hui-spacing-base;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__meta-item {
    display: flex;
    flex-direction: column;
    gap: 2rpx;
  }

  &__meta-label {
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }

  &__meta-value {
    font-size: $hui-font-size-sm;
    line-height: 36rpx;
    color: $hui-text-color;
  }
}

.section {
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
    margin-bottom: $hui-spacing-base;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;

    &::before {
      width: 8rpx;
      height: 28rpx;
      background: $hui-color-primary;
      border-radius: $hui-radius-pill;
      content: '';
    }
  }
}


/* ===== 审批记录 ===== */
.trace {
  &__item {
    display: flex;
    gap: $hui-spacing-sm;
  }

  &__dot {
    width: 12rpx;
    height: 12rpx;
    margin-top: 15rpx;
    background: $hui-border-color;
    border-radius: 50%;
    flex-shrink: 0;

    &.is-active {
      background: $hui-color-primary;
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    padding-bottom: $hui-spacing-sm;
    border-bottom: $hui-hairline;

    &:last-child {
      padding-bottom: 0;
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

  &__empty {
    display: block;
    padding: $hui-spacing-sm 0;
    font-size: $hui-font-size-sm;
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
