<template>
  <view class="desk">
    <view class="bar">
      <view class="bar__search">
        <view class="hui-icon is-xs hui-icon--search" />
        <input
          v-model="keyword"
          class="bar__input"
          placeholder="搜索工单标题"
          confirm-type="search"
          @confirm="reload"
        />
        <view v-if="keyword" class="bar__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
      </view>
    </view>

    <scroll-view class="filters" scroll-x>
      <view
        v-for="option in FILTERS"
        :key="option.value"
        class="chip"
        :class="{ 'is-active': status === option.value }"
        hover-class="hui-press"
        @tap="onFilter(option.value)"
      >
        {{ option.label }}
      </view>
    </scroll-view>

    <state-block
      :state="list.state.value"
      empty-text="还没有服务工单"
      empty-hint="遇到需要后台协助的事项，点击右下角提交"
      :error-text="list.errorText.value"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="goDetail(row.id)"
        >
          <view class="card__head">
            <text class="card__title hui-clamp-2">{{ row.title }}</text>
            <text class="hui-chip" :class="serviceDeskChip(row.status)">
              {{ SERVICE_DESK_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>
          <view class="card__meta hui-row-line">
            <text class="card__assignee hui-ellipsis">
              {{ row.assigneeName ? `处理人 ${row.assigneeName}` : '等待指派处理人' }}
            </text>
            <view class="hui-icon is-xs hui-icon--chevron-right" />
          </view>
          <text class="card__time">提交于 {{ formatTime(row.createdAt) }}</text>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="goCreate">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import {
  listMyServiceDeskRequests,
  serviceDeskChip,
  SERVICE_DESK_STATUS,
  SERVICE_DESK_STATUS_TEXT,
} from '@/api/serviceDesk';

/** 服务台：列表由服务端限定为「我申请的或指派给我的」，这里只做关键字与状态过滤。 */

const FILTERS = [
  { label: '全部', value: '' },
  { label: SERVICE_DESK_STATUS_TEXT[SERVICE_DESK_STATUS.open], value: SERVICE_DESK_STATUS.open },
  { label: SERVICE_DESK_STATUS_TEXT[SERVICE_DESK_STATUS.assigned], value: SERVICE_DESK_STATUS.assigned },
  { label: SERVICE_DESK_STATUS_TEXT[SERVICE_DESK_STATUS.processing], value: SERVICE_DESK_STATUS.processing },
];

const keyword = ref('');
const status = ref('');
let firstShow = true;

const list = usePagedList((pageIndex, pageSize) =>
  listMyServiceDeskRequests(
    { keyword: keyword.value.trim() || undefined, status: status.value || undefined },
    pageIndex,
    pageSize
  )
);

function reload(): Promise<void> {
  return list.loadQuiet(true);
}

function onFilter(value: string): void {
  if (value === status.value) {
    return;
  }
  status.value = value;
  void reload();
}

function clearKeyword(): void {
  keyword.value = '';
  void reload();
}

function goDetail(id: string): void {
  navigateTo(`/pages/service-desk/detail?id=${id}`);
}

function goCreate(): void {
  navigateTo('/pages/service-desk/form');
}

onLoad(() => {
  void reload();
});

onShow(() => {
  // 从录入页返回时刷新，避免刚提交的工单看不到。
  if (firstShow) {
    firstShow = false;
    return;
  }
  void reload();
});

onPullDownRefresh(async () => {
  try {
    await reload();
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void list.loadMore();
});
</script>

<style lang="scss" scoped>
.desk {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.bar {
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
}

.bar__search {
  display: flex;
  align-items: center;
  gap: $hui-spacing-xs;
  height: $hui-tap-height;
  padding: 0 $hui-spacing-base;
  background: $hui-fill;
  border-radius: $hui-radius-btn;
}

.bar__input {
  flex: 1;
  height: 100%;
  font-size: $hui-font-size-sm;
  color: $hui-text-color;
}

.bar__clear {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48rpx;
  height: 48rpx;
}

.filters {
  position: sticky;
  top: 0;
  z-index: 2;
  white-space: nowrap;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: $hui-tap-height;
  padding: 0 $hui-spacing-base;
  margin-right: $hui-spacing-sm;
  font-size: $hui-font-size-sm;
  color: $hui-text-color-secondary;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &.is-active {
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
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

  &__meta {
    margin-top: $hui-spacing-xs;
  }

  &__assignee {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__time {
    display: block;
    margin-top: $hui-spacing-xs;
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

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-card;
}
</style>
