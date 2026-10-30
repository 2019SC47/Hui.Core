<template>
  <view class="meetings">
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
      :state="list.state.value"
      :error-text="list.errorText.value"
      :empty-text="emptyText"
    >
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openDetail(row)"
        >
          <view class="card__head">
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text class="hui-chip" :class="oaMeetingStatusChip(row.status)">
              {{ OA_MEETING_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>

          <text class="card__info hui-ellipsis">{{ formatTime(row.startAt) }} – {{ formatTime(row.endAt) }}</text>

          <view class="card__meta">
            <text v-if="row.roomName" class="card__room hui-ellipsis">{{ row.roomName }}</text>
            <text v-else class="card__room">未订会议室</text>
            <text class="card__time">{{ timeAgo(row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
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
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { navigateTo } from '@/utils/navigate';
import { formatTime, timeAgo } from '@/utils/format';
import { usePagedList } from '@/composables/use-paged-list';
import {
  listOaMeetings,
  oaMeetingStatusChip,
  OA_MEETING_STATUS,
  OA_MEETING_STATUS_TEXT,
  type OaMeeting
} from '@/api/oa';

/** -1 表示不带状态条件，其余值对齐 Core OaMeetingStatuses。 */
const STATUS_FILTERS = [
  { key: -1, label: '全部' },
  { key: OA_MEETING_STATUS.scheduled, label: '待召开' },
  { key: OA_MEETING_STATUS.completed, label: '已完成' },
  { key: OA_MEETING_STATUS.canceled, label: '已取消' },
] as const;

const statusFilter = ref<number>(-1);

function switchStatusFilter(key: number): void {
  if (statusFilter.value === key) {
    return;
  }

  statusFilter.value = key;
  list.beginLoad(true);
}

const statusQuery = computed(() => (statusFilter.value === -1 ? {} : { status: statusFilter.value }));

const emptyText = computed(() =>
  statusFilter.value === -1 ? '你还没有被邀请的会议' : `没有${OA_MEETING_STATUS_TEXT[statusFilter.value]}的会议`
);

const list = usePagedList<OaMeeting>((pageIndex, pageSize) =>
  listOaMeetings(statusQuery.value, pageIndex, pageSize)
);

// 详情页取消或完成后返回，状态要跟着变
onShow(() => {
  list.beginLoad(true);
});

onPullDownRefresh(async () => {
  try {
    await list.loadQuiet(true);
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void list.loadMore();
});

function openDetail(row: OaMeeting): void {
  navigateTo(`/pages/oa/meeting?id=${row.id}`);
}

function create(): void {
  navigateTo('/pages/oa/meeting-create');
}
</script>

<style lang="scss" scoped>
.meetings {
  min-height: 100vh;
  padding-bottom: calc(200rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.status-filter {
  background: $hui-bg-color;

  &__inner {
    display: flex;
    gap: $hui-spacing-sm;
    padding: $hui-spacing-sm $hui-gap-page-x;
    white-space: nowrap;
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
    align-items: center;
    gap: $hui-spacing-xs;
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
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
  }

  &__room {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
    flex-shrink: 0;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

/* 悬浮发起按钮：固定右下角，实色主底 */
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
