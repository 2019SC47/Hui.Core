<template>
  <view class="page">
    <view class="tabs">
      <scroll-view scroll-x :show-scrollbar="false">
        <view class="tabs__inner">
          <view
            v-for="tab in tabs"
            :key="tab.value"
            class="tabs__item hui-chip is-pill"
            :class="{ 'is-on': activeTab === tab.value }"
            hover-class="hui-press"
            @tap="selectTab(tab.value)"
          >
            {{ tab.label }}
          </view>
        </view>
      </scroll-view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="emptyText"
      empty-hint="可在订单详情对已付款的订单发起售后"
      @retry="reload"
    >
      <view class="list">
        <view
          v-for="item in items"
          :key="item.id"
          class="as"
          hover-class="hui-press"
          @tap="openDetail(item.id)"
        >
          <view class="as__head">
            <text class="as__no hui-ellipsis">{{ item.afterSaleNo }}</text>
            <text class="as__status hui-chip" :class="afterSaleStatusChipClass(item.status)">
              {{ afterSaleStatusText(item.status) }}
            </text>
          </view>

          <view v-if="item.firstItemName" class="as__item">
            <image
              v-if="item.firstItemCover"
              class="as__thumb"
              :src="toFileUrl(item.firstItemCover)"
              mode="aspectFill"
            />
            <view v-else class="as__thumb as__thumb--empty">
              <view class="hui-icon is-sm hui-icon--image" />
            </view>
            <text class="as__item-name hui-ellipsis">{{ item.firstItemName }}</text>
            <text v-if="afterSaleItemSummary(item)" class="as__item-count">
              {{ afterSaleItemSummary(item) }}
            </text>
          </view>

          <view class="as__body">
            <view class="as__tags">
              <text class="as__type hui-chip">{{ afterSaleTypeText(item.type) }}</text>
              <text class="as__order hui-ellipsis">订单 {{ item.orderNo }}</text>
              <text v-if="afterSaleOrderStatusText(item.orderStatus)" class="as__order-flag">
                {{ afterSaleOrderStatusText(item.orderStatus) }}
              </text>
            </view>
            <text class="as__amount">{{ formatMoney(item.refundAmount) }}</text>
          </view>

          <view class="as__foot">
            <text class="as__time">{{ formatTime(item.createdAt) }}</text>
            <text class="as__link">查看详情</text>
          </view>
        </view>
        <view v-if="loadingMore" class="list__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { AFTER_SALE_STATUS, listAfterSales } from '@/api/mall';
import { usePagedList } from '@/composables/use-paged-list';
import { formatTime, toFileUrl } from '@/utils/format';
import { formatMoney } from '@/utils/mall';
import {
  AFTER_SALE_STATUS_TEXT,
  afterSaleItemSummary,
  afterSaleOrderStatusText,
  afterSaleStatusChipClass,
  afterSaleStatusText,
  afterSaleTypeText,
} from '@/utils/mall-after-sale';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

/** 页签值用字符串，空串表示不传 status。 */
const tabs = [
  { label: '全部', value: '' },
  { label: AFTER_SALE_STATUS_TEXT[AFTER_SALE_STATUS.pending], value: String(AFTER_SALE_STATUS.pending) },
  { label: AFTER_SALE_STATUS_TEXT[AFTER_SALE_STATUS.approved], value: String(AFTER_SALE_STATUS.approved) },
  { label: AFTER_SALE_STATUS_TEXT[AFTER_SALE_STATUS.rejected], value: String(AFTER_SALE_STATUS.rejected) },
  { label: AFTER_SALE_STATUS_TEXT[AFTER_SALE_STATUS.refunded], value: String(AFTER_SALE_STATUS.refunded) },
  { label: AFTER_SALE_STATUS_TEXT[AFTER_SALE_STATUS.canceled], value: String(AFTER_SALE_STATUS.canceled) },
];

const activeTab = ref('');

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  (pageIndex, pageSize) =>
    listAfterSales({
      pageIndex,
      pageSize,
      status: activeTab.value === '' ? undefined : Number(activeTab.value),
    })
);

const emptyText = computed(() => {
  if (activeTab.value === '') {
    return '还没有售后记录';
  }

  return `暂无「${AFTER_SALE_STATUS_TEXT[Number(activeTab.value)] ?? '该状态'}」的售后记录`;
});

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function selectTab(value: string): void {
  if (activeTab.value === value) {
    return;
  }

  activeTab.value = value;
  void reload();
}

function openDetail(id: string): void {
  navigateTo(`/pages/mall/after-sale?id=${id}`);
}

onLoad((query) => {
  const preset = query?.status;
  if (preset !== undefined && tabs.some((tab) => tab.value === preset)) {
    activeTab.value = preset;
  }
});

onShow(() => {
  void reload();
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.tabs {
  position: sticky;
  top: 0;
  z-index: 10;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    align-items: center;
    padding: $hui-spacing-sm $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
    height: 64rpx;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-xs;
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.as {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__no {
    flex: 1;
    min-width: 0;
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__status {
    flex-shrink: 0;

    /* 结果语义色：全局 chip 只有 warn / accent，成功与危险在这里按同一重量补 */
    &.is-ok {
      color: $hui-color-success;
      background: $hui-color-success-light;
    }

    &.is-danger {
      color: $hui-color-danger;
      background: $hui-color-danger-light;
    }
  }

  &__body {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
  }

  /* 商品摘要行：服务端只内联首件，封面缺失时留同尺寸的浅底图标位，避免名称跳动 */
  &__item {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__thumb {
    flex-shrink: 0;
    width: 88rpx;
    height: 88rpx;
    margin-right: $hui-spacing-sm;
    border-radius: $hui-radius-sm;
    background: $hui-fill;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__item-name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__item-count {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__order-flag {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__tags {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
  }

  &__order {
    min-width: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__amount {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__link {
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }
}
</style>
