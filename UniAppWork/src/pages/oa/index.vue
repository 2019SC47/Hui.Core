<template>
  <view class="oa">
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
            <text class="card__title hui-ellipsis">{{ titleOf(row) }}</text>
            <text class="hui-chip" :class="oaStatusChip(row.status)">
              {{ OA_REQUEST_STATUS_TEXT[row.status] }}
            </text>
          </view>

          <text class="card__info hui-ellipsis">{{ infoOf(row) }}</text>

          <view class="card__meta">
            <text class="card__no">{{ row.requestNo }}</text>
            <text class="card__time">{{ timeAgo(row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="current.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="current.finished.value && current.items.value.length" class="list__more">
          共 {{ current.totalCount.value }} 条
        </view>
      </view>
    </state-block>
    <view class="fab" hover-class="hui-press-dark" @tap="create">
      <view class="hui-icon hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { usePagedList } from '@/composables/use-paged-list';
import {
  listOaExpenses,
  listOaLeaves,
  listOaOvertimes,
  listOaTrips,
  OA_EXPENSE_TYPE_TEXT,
  OA_LEAVE_TYPE_TEXT,
  OA_OVERTIME_SETTLEMENT_TEXT,
  OA_REQUEST_STATUS_TEXT,
  oaStatusChip,
  type OaExpense,
  type OaLeave,
  type OaOvertime,
  type OaRequest,
  type OaTrip,
} from '@/api/oa';

type TabKey = 'leaves' | 'trips' | 'overtimes' | 'expenses';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'leaves', label: '请假' },
  { key: 'trips', label: '出差' },
  { key: 'overtimes', label: '加班' },
  { key: 'expenses', label: '报销' },
];

const active = ref<TabKey>('leaves');

const leavesList = usePagedList<OaLeave>((pageIndex, pageSize) =>
  listOaLeaves({}, pageIndex, pageSize)
);
const tripsList = usePagedList<OaTrip>((pageIndex, pageSize) => listOaTrips({}, pageIndex, pageSize));
const overtimesList = usePagedList<OaOvertime>((pageIndex, pageSize) =>
  listOaOvertimes({}, pageIndex, pageSize)
);
const expensesList = usePagedList<OaExpense>((pageIndex, pageSize) =>
  listOaExpenses({}, pageIndex, pageSize)
);

const LISTS = { leaves: leavesList, trips: tripsList, overtimes: overtimesList, expenses: expensesList };

const TAB_META: Record<TabKey, { empty: string; emptyHint: string }> = {
  leaves: { empty: '还没有请假申请', emptyHint: '点右下角 + 发起第一笔' },
  trips: { empty: '还没有出差申请', emptyHint: '点右下角 + 发起第一笔' },
  overtimes: { empty: '还没有加班申请', emptyHint: '点右下角 + 发起第一笔' },
  expenses: { empty: '还没有报销申请', emptyHint: '点右下角 + 发起第一笔' },
};

const activeTab = computed(() => TAB_META[active.value]);
const current = computed(() => LISTS[active.value]);

function titleOf(row: OaRequest): string {
  if ('leaveType' in row) {
    return `${OA_LEAVE_TYPE_TEXT[row.leaveType] || row.leaveType} · ${row.durationHours} 小时`;
  }
  if ('destination' in row) {
    return `出差 · ${row.destination}`;
  }
  if ('settlementType' in row) {
    return `加班 · ${OA_OVERTIME_SETTLEMENT_TEXT[row.settlementType] || row.settlementType}`;
  }
  return `报销 · ¥ ${row.totalAmount}`;
}

function infoOf(row: OaRequest): string {
  // 列表 DTO 不回报销明细（只有详情回），条目行改显示事由摘要
  if ('items' in row) {
    return row.reason;
  }
  const start = row.startAt.slice(0, 16).replace('T', ' ');
  const end = row.endAt.slice(0, 16).replace('T', ' ');
  if ('durationMinutes' in row) {
    return `${start} 起，共 ${Math.floor(row.durationMinutes / 60)} 小时 ${row.durationMinutes % 60} 分`;
  }
  return `${start} 至 ${end}`;
}

function switchTab(key: TabKey): void {
  if (active.value === key) {
    return;
  }
  active.value = key;
  void LISTS[key].load(true);
}

onShow(() => {
  void LISTS[active.value].load(true);
});

onLoad((options) => {
  const tab = options?.tab;
  if (tab === 'leaves' || tab === 'trips' || tab === 'overtimes' || tab === 'expenses') {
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

function openDetail(row: OaRequest): void {
  const type =
    active.value === 'leaves'
      ? 'leave'
      : active.value === 'trips'
        ? 'trip'
        : active.value === 'overtimes'
          ? 'overtime'
          : 'expense';
  navigateTo(`/pages/oa/detail?type=${type}&id=${row.id}`);
}

const CREATE_TYPES = ['请假申请', '出差申请', '加班申请', '报销申请'] as const;
const CREATE_URLS = [
  '/pages/oa/leave-form',
  '/pages/oa/trip-form',
  '/pages/oa/overtime-form',
  '/pages/oa/expense-form',
] as const;

function create(): void {
  uni.showActionSheet({
    itemList: [...CREATE_TYPES],
    success: ({ tapIndex }) => navigateTo(CREATE_URLS[tapIndex]),
  });
}
</script>

<style lang="scss" scoped>
.oa {
  min-height: 100vh;
  padding-bottom: calc(200rpx + env(safe-area-inset-bottom));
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

  &__info {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
  }

  &__no {
    overflow: hidden;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

/* 悬浮新建按钮：固定右下角，实色主底 */
.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(48rpx + env(safe-area-inset-bottom));
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 112rpx;
  height: 112rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;

  .hui-icon {
    width: 48rpx;
    height: 48rpx;
  }
}
</style>
