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

    <state-block
      :state="current.state.value"
      :empty-text="activeTab.empty"
      :empty-hint="activeTab.emptyHint"
      :error-text="current.errorText.value"
      @retry="current.load(true)"
    >
      <view class="list">
        <view
          v-for="row in current.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openDetail(row)"
        >
          <view class="card__head">
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text
              v-if="statusTextOf(row)"
              class="hui-chip"
              :class="statusChipOf(row)"
            >
              {{ statusTextOf(row) }}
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

        <view v-if="current.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="current.finished.value && current.items.value.length" class="list__more">
          共 {{ current.totalCount.value }} 条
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
import { usePagedList } from '@/composables/use-paged-list';
import {
  listMyCompletedTasks,
  listMyInitiatedInstances,
  listMyPendingTasks,
  WORKFLOW_ACTION_TEXT,
  WORKFLOW_PRIORITY_TEXT,
  WORKFLOW_TASK_STATUS,
  WORKFLOW_TASK_STATUS_TEXT,
  type WorkflowInstance,
  type WorkflowTask,
} from '@/api/workflow';

type TabKey = 'pending' | 'completed' | 'initiated';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'pending', label: '待办' },
  { key: 'completed', label: '已办' },
  { key: 'initiated', label: '我发起' },
];

const active = ref<TabKey>('pending');

function buildTaskList(kind: 'pending' | 'completed') {
  return usePagedList<WorkflowTask>((pageIndex, pageSize) =>
    kind === 'pending'
      ? listMyPendingTasks({}, pageIndex, pageSize)
      : listMyCompletedTasks({}, pageIndex, pageSize)
  );
}

const pendingList = buildTaskList('pending');
const completedList = buildTaskList('completed');
/** 我发起的条目是实例而不是任务，状态与跳转参数不同，单独一套状态。 */
const initiatedList = usePagedList<WorkflowInstance>((pageIndex, pageSize) =>
  listMyInitiatedInstances({}, pageIndex, pageSize)
);

const LISTS = { pending: pendingList, completed: completedList, initiated: initiatedList };

const TAB_META: Record<TabKey, { empty: string; emptyHint: string }> = {
  pending: { empty: '暂无待办', emptyHint: '有需要你处理的审批时会出现在这里' },
  completed: { empty: '还没有办过的审批', emptyHint: '' },
  initiated: { empty: '还没有发起过申请', emptyHint: 'OA 申请发起入口从 UW2 批次接入' },
};

const activeTab = computed(() => TAB_META[active.value]);
const current = computed(() => LISTS[active.value]);

/** 已办条目带本人动作，标题状态改为动作本身，和待办的「待处理」区分开。 */
function statusTextOf(row: WorkflowTask | WorkflowInstance): string {
  if ('taskNo' in row) {
    if (row.status === WORKFLOW_TASK_STATUS.completed && row.action) {
      return WORKFLOW_ACTION_TEXT[row.action] ?? row.status;
    }
    return WORKFLOW_TASK_STATUS_TEXT[row.status] ?? row.status;
  }
  return row.currentNodeName || '';
}

function statusChipOf(row: WorkflowTask | WorkflowInstance): string {
  if ('taskNo' in row) {
    if (row.action === 'reject' || row.status === WORKFLOW_TASK_STATUS.rejected) {
      return 'is-top';
    }
    if (row.status === WORKFLOW_TASK_STATUS.completed) {
      return 'is-on';
    }
    return 'is-accent';
  }
  return 'is-outline';
}

function switchTab(key: TabKey): void {
  if (active.value === key) {
    return;
  }
  active.value = key;
  void LISTS[key].load(true);
}

/** 返回本页就刷新当前签第一页：审批动作发生在详情页，回来直接看到状态翻转。 */
onShow(() => {
  void LISTS[active.value].load(true);
});

onLoad((options) => {
  const tab = options?.tab;
  if (tab === 'pending' || tab === 'completed' || tab === 'initiated') {
    active.value = tab;
  }
});

onPullDownRefresh(async () => {
  try {
    await LISTS[active.value].load(true);
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void LISTS[active.value].loadMore();
});

function openDetail(row: WorkflowTask | WorkflowInstance): void {
  const id = 'instanceId' in row ? row.instanceId : row.id;
  const cancelFlag = active.value === 'initiated' ? '&canCancel=1' : '';
  navigateTo(`/pages/workflow/instance?id=${id}${cancelFlag}`);
}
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
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}
</style>
