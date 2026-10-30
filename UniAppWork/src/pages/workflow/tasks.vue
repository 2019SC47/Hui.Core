<template>
  <view class="tasks">
    <view class="tabs">
      <view
        v-for="tab in TABS"
        :key="tab.key"
        class="tabs__item"
        :class="{ 'is-active': active === tab.key }"
        hover-class="hui-press"
        @tap="switchTab(tab.key)"
      >
        <text class="tabs__text">{{ tab.label }}</text>
      </view>
    </view>

    <view v-if="active === 'pending'" class="claim-filter">
      <text
        v-for="option in CLAIM_FILTERS"
        :key="option.key"
        class="hui-chip claim-filter__item"
        :class="{ 'is-accent': claimFilter === option.key }"
        hover-class="hui-press"
        @tap="switchClaimFilter(option.key)"
      >
        {{ option.label }}
      </text>
    </view>

    <state-block
      :state="activeState"
      :empty-text="activeTab.empty"
      :empty-hint="activeTab.emptyHint"
      :error-text="activeErrorText"
      @retry="reloadActive"
    >
      <view v-if="active === 'pending'" class="list">
        <view
          v-for="row in pendingList.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openPending(row)"
        >
          <view class="card__head">
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text class="hui-chip" :class="row.claimedByMe ? 'is-on' : row.canClaim ? 'is-accent' : 'is-outline'">
              {{ pendingStatusText(row) }}
            </text>
          </view>

          <view v-if="row.priority && row.priority !== 'normal'" class="card__flags">
            <text class="hui-chip is-warn">{{ priorityText(row.priority) }}</text>
            <text v-if="row.isOverdue" class="hui-chip is-top">已逾期</text>
          </view>

          <view class="card__pending-meta">
            <text class="card__context hui-ellipsis">{{ pendingContextText(row) }}</text>
            <text class="card__time">{{ timeAgo(row.createdAt) }}</text>
          </view>

          <view v-if="row.summary" class="card__comment hui-clamp-2">
            <text class="card__comment-text">{{ row.summary }}</text>
          </view>

          <view v-if="primaryActionOf(row) || releaseActionOf(row) || unsupportedHint(row)" class="card__actions" @tap.stop>
            <text v-if="unsupportedHint(row)" class="card__unsupported">{{ unsupportedHint(row) }}</text>
            <button
              v-if="releaseActionOf(row)"
              class="card__action is-secondary"
              size="mini"
              hover-class="hui-press"
              @tap="executePendingAction(row, releaseActionOf(row)!)"
            >
              {{ releaseActionOf(row)!.label }}
            </button>
            <button
              v-if="primaryActionOf(row)"
              class="card__action"
              size="mini"
              hover-class="hui-press"
              @tap="executePendingAction(row, primaryActionOf(row)!)"
            >
              {{ primaryActionOf(row)!.label }}
            </button>
          </view>
        </view>

        <view v-if="pendingList.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="pendingList.finished.value && pendingList.items.value.length" class="list__more">
          共 {{ pendingList.totalCount.value }} 条
        </view>
      </view>

      <view v-else class="list">
        <view
          v-for="row in historyItems"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openHistoryDetail(row)"
        >
          <view class="card__head">
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text v-if="historyStatusText(row)" class="hui-chip" :class="historyStatusChip(row)">
              {{ historyStatusText(row) }}
            </text>
          </view>

          <view v-if="row.priority && row.priority !== 'normal'" class="card__flags">
            <text class="hui-chip is-warn">{{ WORKFLOW_PRIORITY_TEXT[row.priority] || row.priority }}</text>
          </view>

          <view class="card__meta">
            <user-avatar
              :user-id="row.starterId"
              :src="toFileUrl(row.starterAvatar)"
              :name="row.starterName"
              :size="40"
            />
            <text class="card__starter hui-ellipsis">{{ row.starterName }}</text>
            <text class="card__time">{{ timeAgo(row.createdAt) }}</text>
          </view>

          <view v-if="'comment' in row && row.comment" class="card__comment hui-clamp-2">
            <text class="card__comment-text">{{ row.comment }}</text>
          </view>
        </view>

        <view v-if="historyLoadingMore" class="list__more">加载中…</view>
        <view v-else-if="historyFinished && historyItems.length" class="list__more">
          共 {{ historyTotalCount }} 条
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import userAvatar from '@/components/user-avatar/user-avatar.vue';
import { navigateTo } from '@/utils/navigate';
import { timeAgo, toFileUrl } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';
import { usePagedList } from '@/composables/use-paged-list';
import {
  listMyCompletedTasks,
  listMyInitiatedInstances,
  WORKFLOW_ACTION_TEXT,
  WORKFLOW_PRIORITY_TEXT,
  WORKFLOW_TASK_STATUS,
  WORKFLOW_TASK_STATUS_TEXT,
  type WorkflowInstance,
  type WorkflowTask,
} from '@/api/workflow';
import {
  claimWorkItem,
  completeOaTask,
  listPendingWorkItems,
  releaseWorkItem,
  WORK_ITEM_ACTION_CODES,
  type WorkItem,
  type WorkItemAction,
} from '@/api/work-items';

type TabKey = 'pending' | 'completed' | 'initiated';
type HistoryRow = WorkflowTask | WorkflowInstance;

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'pending', label: '待办' },
  { key: 'completed', label: '已办' },
  { key: 'initiated', label: '我发起' },
];

const active = ref<TabKey>('pending');
type ClaimFilter = 'all' | 'unclaimed' | 'mine';

const CLAIM_FILTERS: Array<{ key: ClaimFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'unclaimed', label: '待领取' },
  { key: 'mine', label: '我已领取' },
];

const claimFilter = ref<ClaimFilter>('all');

const pendingList = usePagedList<WorkItem>((pageIndex, pageSize) =>
  listPendingWorkItems(
    claimFilter.value === 'all' ? {} : { claimState: claimFilter.value },
    pageIndex,
    pageSize
  )
);

function switchClaimFilter(key: ClaimFilter): void {
  if (claimFilter.value === key) {
    return;
  }
  claimFilter.value = key;
  pendingList.beginLoad(true);
}
const completedList = usePagedList<WorkflowTask>((pageIndex, pageSize) => listMyCompletedTasks({}, pageIndex, pageSize));
const initiatedList = usePagedList<WorkflowInstance>((pageIndex, pageSize) => listMyInitiatedInstances({}, pageIndex, pageSize));

const TAB_META: Record<TabKey, { empty: string; emptyHint: string }> = {
  pending: { empty: '暂无待办', emptyHint: '需要你处理的审批、任务和确认会出现在这里' },
  completed: { empty: '还没有办过的审批', emptyHint: '' },
  initiated: { empty: '还没有发起过申请', emptyHint: '' },
};

const activeTab = computed(() => TAB_META[active.value]);
const activeState = computed(() => active.value === 'pending'
  ? pendingList.state.value
  : active.value === 'completed'
    ? completedList.state.value
    : initiatedList.state.value);
const activeErrorText = computed(() => active.value === 'pending'
  ? pendingList.errorText.value
  : active.value === 'completed'
    ? completedList.errorText.value
    : initiatedList.errorText.value);
const historyItems = computed<HistoryRow[]>(() => active.value === 'completed'
  ? completedList.items.value
  : initiatedList.items.value);
const historyLoadingMore = computed(() => active.value === 'completed'
  ? completedList.loadingMore.value
  : initiatedList.loadingMore.value);
const historyFinished = computed(() => active.value === 'completed'
  ? completedList.finished.value
  : initiatedList.finished.value);
const historyTotalCount = computed(() => active.value === 'completed'
  ? completedList.totalCount.value
  : initiatedList.totalCount.value);

const supportedPendingActions = new Set<string>([
  WORK_ITEM_ACTION_CODES.claim,
  WORK_ITEM_ACTION_CODES.release,
  WORK_ITEM_ACTION_CODES.workflowTaskOpen,
  WORK_ITEM_ACTION_CODES.oaTaskComplete,
]);

function isSupportedAction(code: string): boolean {
  return supportedPendingActions.has(code);
}

function supportsPostClaimAction(row: WorkItem): boolean {
  return row.actions.some(action =>
    action.requiresClaim
    && action.eligible
    && action.code !== WORK_ITEM_ACTION_CODES.claim
    && action.code !== WORK_ITEM_ACTION_CODES.release
    && isSupportedAction(action.code)
  );
}

function primaryActionOf(row: WorkItem): WorkItemAction | undefined {
  const primary = row.actions.find(action => action.enabled && action.isPrimary && isSupportedAction(action.code));
  if (primary?.code === WORK_ITEM_ACTION_CODES.claim && !supportsPostClaimAction(row)) {
    return undefined;
  }
  return primary || row.actions.find(action =>
    action.enabled
    && action.code !== WORK_ITEM_ACTION_CODES.release
    && isSupportedAction(action.code)
  );
}

function releaseActionOf(row: WorkItem): WorkItemAction | undefined {
  return row.actions.find(action => action.enabled && action.code === WORK_ITEM_ACTION_CODES.release);
}

function unsupportedHint(row: WorkItem): string {
  const hasUnsupportedBusinessAction = row.actions.some(action =>
    action.code !== WORK_ITEM_ACTION_CODES.claim
    && action.code !== WORK_ITEM_ACTION_CODES.release
    && !isSupportedAction(action.code)
  );
  if (!hasUnsupportedBusinessAction) return '';
  if (row.claimedByMe) return '当前移动端暂不支持业务处理，可释放后改用支持该业务的客户端。';
  if (row.canClaim) return '当前移动端暂不支持领取后的业务处理，请使用支持该业务的客户端。';
  return '当前移动端暂不支持该业务处理。';
}

function pendingStatusText(row: WorkItem): string {
  if (row.canClaim) return '待领取';
  if (row.claimedByMe) return '已领取';
  return row.actionLabel || '待处理';
}

function pendingContextText(row: WorkItem): string {
  return row.contextName || row.contextCode || row.businessSystemCode.toUpperCase();
}

function priorityText(priority: string): string {
  if (priority === 'urgent' || priority === 'critical') return '紧急';
  if (priority === 'high') return '高';
  if (priority === 'low') return '低';
  return '普通';
}

function historyStatusText(row: HistoryRow): string {
  if ('taskNo' in row) {
    if (row.status === WORKFLOW_TASK_STATUS.completed && row.action) {
      return WORKFLOW_ACTION_TEXT[row.action] ?? row.status;
    }
    return WORKFLOW_TASK_STATUS_TEXT[row.status] ?? row.status;
  }
  return row.currentNodeName || '';
}

function historyStatusChip(row: HistoryRow): string {
  if ('taskNo' in row) {
    if (row.action === 'reject' || row.status === WORKFLOW_TASK_STATUS.rejected) return 'is-top';
    if (row.status === WORKFLOW_TASK_STATUS.completed) return 'is-on';
    return 'is-accent';
  }
  return 'is-outline';
}

function newCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function executePendingAction(row: WorkItem, action: WorkItemAction): Promise<void> {
  try {
    if (action.code === WORK_ITEM_ACTION_CODES.claim) {
      await claimWorkItem(row.id);
      showToast('待办已领取', 'success');
      await pendingList.loadQuiet(true);
      return;
    }
    if (action.code === WORK_ITEM_ACTION_CODES.release) {
      if (!await showConfirm(`释放“${row.title}”后会回到公共待办池。`, '释放待办')) return;
      await releaseWorkItem(row.id);
      showToast('待办已释放', 'success');
      await pendingList.loadQuiet(true);
      return;
    }
    if (action.code === WORK_ITEM_ACTION_CODES.workflowTaskOpen) {
      if (!row.contextId) {
        showToast('当前审批缺少流程上下文');
        return;
      }
      navigateTo(`/pages/workflow/instance?id=${row.contextId}`);
      return;
    }
    if (action.code === WORK_ITEM_ACTION_CODES.oaTaskComplete) {
      if (!await showConfirm(`确认完成任务“${row.title}”？`, '完成任务')) return;
      await completeOaTask(row, newCommandId());
      showToast('任务已完成', 'success');
      await pendingList.loadQuiet(true);
      return;
    }
    showToast('当前移动端暂不支持这个待办动作');
  } catch (error) {
    toastError(error);
  }
}

function openPending(row: WorkItem): void {
  const action = primaryActionOf(row);
  if (action?.behavior === 'navigate') {
    void executePendingAction(row, action);
  }
}

function openHistoryDetail(row: HistoryRow): void {
  const id = 'instanceId' in row ? row.instanceId : row.id;
  navigateTo(`/pages/workflow/instance?id=${id}`);
}

async function loadActive(reset: boolean): Promise<void> {
  if (active.value === 'pending') await pendingList.loadQuiet(reset);
  else if (active.value === 'completed') await completedList.loadQuiet(reset);
  else await initiatedList.loadQuiet(reset);
}

function reloadActive(): void {
  void loadActive(true);
}

function switchTab(key: TabKey): void {
  if (active.value === key) return;
  active.value = key;
  void loadActive(true);
}

onShow(() => {
  void loadActive(true);
});

onLoad((options) => {
  const tab = options?.tab;
  if (tab === 'pending' || tab === 'completed' || tab === 'initiated') active.value = tab;
});

onPullDownRefresh(async () => {
  try {
    await loadActive(true);
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  if (active.value === 'pending') void pendingList.loadMore();
  else if (active.value === 'completed') void completedList.loadMore();
  else void initiatedList.loadMore();
});
</script>

<style lang="scss" scoped>
.tasks {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.tabs {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__item {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;

    &.is-active::after {
      position: absolute;
      bottom: 0;
      left: 50%;
      width: 48rpx;
      height: 6rpx;
      background: $hui-color-primary;
      border-radius: $hui-radius-pill;
      content: '';
      transform: translateX(-50%);
    }
  }

  &__text {
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;

    .is-active & {
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary-text;
    }
  }
}

.claim-filter {
  display: flex;
  gap: $hui-spacing-xs;
  padding: $hui-spacing-sm $hui-gap-page-x 0;

  &__item {
    // hui-chip 默认灰底，选中态用品牌浅底
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__flags {
    display: flex;
    gap: $hui-spacing-xs;
    margin-top: $hui-spacing-xs;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
    margin-top: $hui-spacing-sm;
  }

  &__pending-meta {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
    margin-top: $hui-spacing-sm;
  }

  &__context {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__starter {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__comment {
    padding: $hui-spacing-xs $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-sm;
  }

  &__comment-text {
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
  }

  &__actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: $hui-spacing-xs;
    margin-top: $hui-spacing-sm;
  }

  &__unsupported {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    line-height: 34rpx;
    color: $hui-text-color-secondary;
  }

  &__action {
    flex-shrink: 0;
    min-width: 128rpx;
    height: 64rpx;
    padding: 0 $hui-spacing-sm;
    margin: 0;
    font-size: $hui-font-size-sm;
    line-height: 64rpx;
    color: $hui-color-primary-text;
    background: $hui-color-primary;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &.is-secondary {
      color: $hui-text-color;
      background: $hui-fill;
    }
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
