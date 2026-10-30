<template>
  <view class="circulations">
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
            <text class="hui-chip" :class="oaCirculationStatusChip(row.status)">
              {{ OA_CIRCULATION_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>

          <text class="card__doc hui-ellipsis">
            {{ OA_DOCUMENT_DIRECTION_TEXT[row.direction] || row.direction }}
            <text v-if="row.documentNo"> · {{ row.documentNo }}</text>
            <text> · 第 {{ row.versionNo }} 版</text>
          </text>

          <view class="card__meta">
            <text v-if="row.acknowledgedAt" class="card__due">已签收 {{ formatTime(row.acknowledgedAt) }}</text>
            <text v-else-if="row.dueAt" class="card__due" :class="{ 'card__due--late': isOverdue(row) }">
              {{ isOverdue(row) ? '已逾期，期限 ' : '期限 ' }}{{ formatTime(row.dueAt) }}
            </text>
            <text v-else class="card__due">未设签收期限</text>
            <text class="card__time">{{ timeAgo(row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>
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
  listOaCirculations,
  oaCirculationStatusChip,
  OA_CIRCULATION_STATUS,
  OA_CIRCULATION_STATUS_TEXT,
  OA_DOCUMENT_DIRECTION_TEXT,
  type OaCirculation
} from '@/api/oa';

/** 空串表示不带状态条件，其余值对齐 Core 存库的传阅状态字符串。 */
const STATUS_FILTERS = [
  { key: '', label: '全部' },
  { key: OA_CIRCULATION_STATUS.open, label: '待签收' },
  { key: OA_CIRCULATION_STATUS.closed, label: '已关闭' },
] as const;

const statusFilter = ref<string>('');

function switchStatusFilter(key: string): void {
  if (statusFilter.value === key) {
    return;
  }

  statusFilter.value = key;
  list.beginLoad(true);
}

const statusQuery = computed(() => (statusFilter.value ? { status: statusFilter.value } : {}));

const emptyText = computed(() =>
  statusFilter.value
    ? `没有${OA_CIRCULATION_STATUS_TEXT[statusFilter.value]}的传阅`
    : '还没有公文传阅给你'
);

const list = usePagedList<OaCirculation>((pageIndex, pageSize) =>
  listOaCirculations(statusQuery.value, pageIndex, pageSize)
);

// 详情页签收后返回，状态和期限提示要跟着变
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

/** 只有还没签收的传阅才谈逾期：已关闭但本人未签收同样要提醒。 */
function isOverdue(row: OaCirculation): boolean {
  if (row.acknowledgedAt || !row.dueAt) {
    return false;
  }

  return Date.parse(row.dueAt) < Date.now();
}

function openDetail(row: OaCirculation): void {
  navigateTo(`/pages/oa/circulation?id=${row.id}`);
}
</script>

<style lang="scss" scoped>
.circulations {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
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

  &__doc {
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

  &__due {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;

    &--late {
      color: $hui-color-danger;
    }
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
</style>
