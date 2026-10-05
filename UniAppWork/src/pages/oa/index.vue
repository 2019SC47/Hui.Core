<template>
  <view class="oa">
    <scroll-view class="tabs" scroll-x :show-scrollbar="false">
      <view class="tabs__inner">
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
    </scroll-view>

    <scroll-view class="status-filter" scroll-x :show-scrollbar="false">
      <view class="status-filter__inner">
        <text
          v-for="option in STATUS_FILTERS"
          :key="option.key"
          class="hui-chip status-filter__item"
          :class="{ 'is-accent': statusFilter === option.key }"
          hover-class="hui-press"
          @tap="switchStatusFilter(option.key)"
        >
          {{ option.label }}
        </text>
      </view>
    </scroll-view>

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
  listOaAssetLoans,
  listOaCertificateLoans,
  listOaExpenses,
  listOaLeaves,
  listOaOvertimes,
  listOaSealRequests,
  listOaSupplyRequests,
  listOaTrips,
  listOaVehicleRequests,
  listOaVisitorRequests,
  OA_EXPENSE_TYPE_TEXT,
  OA_LEAVE_TYPE_TEXT,
  OA_LOAN_EXECUTION_STATUS_TEXT,
  OA_OVERTIME_SETTLEMENT_TEXT,
  OA_REQUEST_STATUS_TEXT,
  oaStatusChip,
  type OaAssetLoan,
  type OaCertificateLoan,
  type OaExpense,
  type OaLeave,
  type OaOvertime,
  type OaRequest,
  type OaSealRequest,
  type OaSupplyRequest,
  type OaTrip,
  type OaVehicleRequest,
  type OaVisitorRequest,
} from '@/api/oa';

type TabKey =
  | 'leaves'
  | 'trips'
  | 'overtimes'
  | 'expenses'
  | 'vehicles'
  | 'seals'
  | 'supplies'
  | 'visitors'
  | 'certificates'
  | 'assets';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'leaves', label: '请假' },
  { key: 'trips', label: '出差' },
  { key: 'overtimes', label: '加班' },
  { key: 'expenses', label: '报销' },
  { key: 'vehicles', label: '用车' },
  { key: 'seals', label: '用印' },
  { key: 'supplies', label: '物资' },
  { key: 'visitors', label: '访客' },
  { key: 'certificates', label: '证照' },
  { key: 'assets', label: '资产' },
];

const active = ref<TabKey>('leaves');

/** 状态筛选十类共用：key 即 OaRequestStatuses 值，-1 表示不过滤。 */
type StatusFilter = -1 | 0 | 1 | 2 | 3 | 4;

const STATUS_FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: -1, label: '全部' },
  { key: 0, label: '草稿' },
  { key: 1, label: '审批中' },
  { key: 2, label: '已通过' },
  { key: 3, label: '已驳回' },
  { key: 4, label: '已撤销' },
];

const statusFilter = ref<StatusFilter>(-1);

const statusQuery = computed(() => (statusFilter.value === -1 ? {} : { status: statusFilter.value }));

function switchStatusFilter(key: StatusFilter): void {
  if (statusFilter.value === key) {
    return;
  }
  statusFilter.value = key;
  // 只重拉当前签；其余签在切换时本来就会按最新筛选重取
  void LISTS[active.value].load(true);
}

const leavesList = usePagedList<OaLeave>((pageIndex, pageSize) =>
  listOaLeaves(statusQuery.value, pageIndex, pageSize)
);
const tripsList = usePagedList<OaTrip>((pageIndex, pageSize) => listOaTrips(statusQuery.value, pageIndex, pageSize));
const overtimesList = usePagedList<OaOvertime>((pageIndex, pageSize) =>
  listOaOvertimes(statusQuery.value, pageIndex, pageSize)
);
const expensesList = usePagedList<OaExpense>((pageIndex, pageSize) =>
  listOaExpenses(statusQuery.value, pageIndex, pageSize)
);
const vehiclesList = usePagedList<OaVehicleRequest>((pageIndex, pageSize) =>
  listOaVehicleRequests(statusQuery.value, pageIndex, pageSize)
);
const sealsList = usePagedList<OaSealRequest>((pageIndex, pageSize) =>
  listOaSealRequests(statusQuery.value, pageIndex, pageSize)
);
const suppliesList = usePagedList<OaSupplyRequest>((pageIndex, pageSize) =>
  listOaSupplyRequests(statusQuery.value, pageIndex, pageSize)
);
const visitorsList = usePagedList<OaVisitorRequest>((pageIndex, pageSize) =>
  listOaVisitorRequests(statusQuery.value, pageIndex, pageSize)
);
const certificatesList = usePagedList<OaCertificateLoan>((pageIndex, pageSize) =>
  listOaCertificateLoans(statusQuery.value, pageIndex, pageSize)
);
const assetsList = usePagedList<OaAssetLoan>((pageIndex, pageSize) =>
  listOaAssetLoans(statusQuery.value, pageIndex, pageSize)
);

const LISTS = {
  leaves: leavesList,
  trips: tripsList,
  overtimes: overtimesList,
  expenses: expensesList,
  vehicles: vehiclesList,
  seals: sealsList,
  supplies: suppliesList,
  visitors: visitorsList,
  certificates: certificatesList,
  assets: assetsList,
};

const TAB_META: Record<TabKey, { empty: string; emptyHint: string }> = {
  leaves: { empty: '还没有请假申请', emptyHint: '点右下角 + 发起第一笔' },
  trips: { empty: '还没有出差申请', emptyHint: '点右下角 + 发起第一笔' },
  overtimes: { empty: '还没有加班申请', emptyHint: '点右下角 + 发起第一笔' },
  expenses: { empty: '还没有报销申请', emptyHint: '点右下角 + 发起第一笔' },
  vehicles: { empty: '还没有用车申请', emptyHint: '点右下角 + 发起第一笔' },
  seals: { empty: '还没有用印申请', emptyHint: '点右下角 + 发起第一笔' },
  supplies: { empty: '还没有物资申请', emptyHint: '点右下角 + 发起第一笔' },
  visitors: { empty: '还没有访客申请', emptyHint: '点右下角 + 发起第一笔' },
  certificates: { empty: '还没有证照借用', emptyHint: '点右下角 + 发起第一笔' },
  assets: { empty: '还没有资产借用', emptyHint: '点右下角 + 发起第一笔' },
};

const activeTab = computed(() => TAB_META[active.value]);
const current = computed(() => LISTS[active.value]);

/** 当前签决定条目类型，列表接口返回的成员类型是确定的，直接按签映射，不做字段嗅探。 */
function titleOf(row: OaRequest): string {
  switch (active.value) {
    case 'leaves': {
      const item = row as unknown as OaLeave;
      return `${OA_LEAVE_TYPE_TEXT[item.leaveType] || item.leaveType} · ${item.durationHours} 小时`;
    }
    case 'trips':
      return `出差 · ${(row as unknown as OaTrip).destination}`;
    case 'overtimes': {
      const item = row as unknown as OaOvertime;
      return `加班 · ${OA_OVERTIME_SETTLEMENT_TEXT[item.settlementType] || item.settlementType}`;
    }
    case 'expenses':
      return `报销 · ¥ ${(row as unknown as OaExpense).totalAmount}`;
    case 'vehicles': {
      const item = row as unknown as OaVehicleRequest;
      return `用车 · ${item.destination} · ${item.passengerCount} 人`;
    }
    case 'seals': {
      const item = row as unknown as OaSealRequest;
      return `用印 · ${item.documentTitle}`;
    }
    case 'supplies':
      return '物资领用';
    case 'visitors':
      return `访客 · ${(row as unknown as OaVisitorRequest).visitorName}`;
    case 'certificates': {
      const item = row as unknown as OaCertificateLoan;
      return `证照 · ${item.certificateName}`;
    }
    case 'assets': {
      const item = row as unknown as OaAssetLoan;
      return `资产 · ${item.assetName}`;
    }
  }
}

function infoOf(row: OaRequest): string {
  switch (active.value) {
    case 'leaves': {
      const item = row as unknown as OaLeave;
      return `${short(item.startAt)} 至 ${short(item.endAt)}`;
    }
    case 'trips': {
      const item = row as unknown as OaTrip;
      return `${short(item.startAt)} 至 ${short(item.endAt)} · 预计 ¥ ${item.estimatedAmount}`;
    }
    case 'overtimes': {
      const item = row as unknown as OaOvertime;
      return `${short(item.startAt)} 起，共 ${Math.floor(item.durationMinutes / 60)} 小时 ${item.durationMinutes % 60} 分`;
    }
    case 'expenses':
      // 列表 DTO 不回报销明细，条目行显示事由摘要
      return (row as unknown as OaExpense).reason;
    case 'vehicles': {
      const item = row as unknown as OaVehicleRequest;
      return `${short(item.startAt)} 起 · ${item.purpose}`;
    }
    case 'seals': {
      const item = row as unknown as OaSealRequest;
      return `${item.sealName || '用印'} · ${item.copies} 份 · ${item.purpose}`;
    }
    case 'supplies':
      return (row as unknown as OaSupplyRequest).purpose;
    case 'visitors': {
      const item = row as unknown as OaVisitorRequest;
      return `${short(item.startAt)} 起 · 接待人 ${item.hostEmployeeName}`;
    }
    case 'certificates': {
      const item = row as unknown as OaCertificateLoan;
      return `应还 ${short(item.expectedReturnAt)} · ${OA_LOAN_EXECUTION_STATUS_TEXT[item.executionStatus] || item.executionStatus}`;
    }
    case 'assets': {
      const item = row as unknown as OaAssetLoan;
      return `应还 ${short(item.expectedReturnAt)} · ${OA_LOAN_EXECUTION_STATUS_TEXT[item.executionStatus] || item.executionStatus}`;
    }
  }
}

function short(value: string): string {
  return value.slice(0, 16).replace('T', ' ');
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
  if (TABS.some((item) => item.key === tab)) {
    active.value = tab as TabKey;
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

type DetailType =
  | 'leave'
  | 'trip'
  | 'overtime'
  | 'expense'
  | 'vehicle'
  | 'seal'
  | 'visitor'
  | 'supply'
  | 'certificate'
  | 'asset';

function openDetail(row: OaRequest): void {
  const type: DetailType =
    'leaveType' in row
      ? 'leave'
      : 'estimatedAmount' in row
        ? 'trip'
        : 'durationMinutes' in row
          ? 'overtime'
          : 'totalAmount' in row
            ? 'expense'
            : 'passengerCount' in row
              ? 'vehicle'
              : 'documentTitle' in row
                ? 'seal'
                : 'visitorName' in row
                  ? 'visitor'
                  : 'supply';
  navigateTo(`/pages/oa/detail?type=${type}&id=${row.id}`);
}

/** 新建入口两级选择：先人事 / 行政大类，再选具体申请（ActionSheet 上限 6 项）。 */
const CREATE_GROUPS: Array<{ group: string; types: Array<{ label: string; url: string }> }> = [
  {
    group: '人事类',
    types: [
      { label: '请假申请', url: '/pages/oa/leave-form' },
      { label: '出差申请', url: '/pages/oa/trip-form' },
      { label: '加班申请', url: '/pages/oa/overtime-form' },
      { label: '报销申请', url: '/pages/oa/expense-form' },
    ],
  },
  {
    group: '行政类',
    types: [
      { label: '用车申请', url: '/pages/oa/request-form?type=vehicle' },
      { label: '用印申请', url: '/pages/oa/request-form?type=seal' },
      { label: '物资领用', url: '/pages/oa/request-form?type=supply' },
      { label: '访客申请', url: '/pages/oa/request-form?type=visitor' },
      { label: '证照借用', url: '/pages/oa/request-form?type=certificate' },
      { label: '资产借用', url: '/pages/oa/request-form?type=asset' },
    ],
  },
];

function create(): void {
  uni.showActionSheet({
    itemList: CREATE_GROUPS.map((group) => group.group),
    success: ({ tapIndex }) => {
      uni.showActionSheet({
        itemList: CREATE_GROUPS[tapIndex].types.map((type) => type.label),
        success: ({ tapIndex: inner }) => navigateTo(CREATE_GROUPS[tapIndex].types[inner].url),
      });
    },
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
  white-space: nowrap;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__inner {
    display: inline-flex;
    padding: 0 $hui-spacing-sm;
  }

  &__item {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 128rpx;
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

.status-filter {
  white-space: nowrap;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__inner {
    display: inline-flex;
    gap: $hui-spacing-xs;
    padding: $hui-spacing-sm $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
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
