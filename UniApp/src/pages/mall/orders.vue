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
      empty-text="还没有相关订单"
      empty-hint="去商城看看大家都在买什么"
      @retry="reload"
    >
      <view class="orders">
        <view v-for="order in items" :key="order.id" class="order" hover-class="hui-press" @tap="openOrder(order.id)">
          <view class="order__head">
            <text class="order__no hui-ellipsis">{{ order.orderNo }}</text>
            <text class="order__status hui-chip" :class="statusChipClass(order.orderStatus)">
              {{ statusText(order) }}
            </text>
          </view>

          <view v-for="item in order.items.slice(0, 3)" :key="item.skuId" class="order__item">
            <image v-if="item.cover" class="order__img" :src="toFileUrl(item.cover)" mode="aspectFill" />
            <view v-else class="order__img order__img--empty">
              <view class="hui-icon is-sm hui-icon--image" />
            </view>
            <text class="order__item-name hui-ellipsis">{{ item.productName }}</text>
            <text class="order__item-qty">× {{ item.quantity }}</text>
          </view>
          <text v-if="order.items.length > 3" class="order__more">等 {{ order.items.length }} 件商品</text>

          <view class="order__foot">
            <view class="order__money">
              <text class="order__pay">待付 {{ formatMoney(order.payableAmount) }}</text>
              <text v-if="countdownText(order)" class="order__countdown">
                <view class="hui-icon is-xs order__count-icon hui-icon--clock" />
                {{ countdownText(order) }}
              </text>
              <text
                v-if="afterSaleMarkText(order)"
                class="order__after hui-chip"
                :class="afterSaleStatusChipClass(order.afterSaleStatus ?? -1)"
              >
                {{ afterSaleMarkText(order) }}
              </text>
            </view>
            <text class="order__time">{{ formatTime(order.createdAt) }}</text>
          </view>
        </view>
        <view v-if="loadingMore" class="orders__hint">加载中...</view>
        <view v-else-if="finished && items.length" class="orders__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onHide, onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listOrders, ORDER_STATUS, ORDER_STATUS_TEXT, type MallOrder } from '@/api/mall';
import { usePagedList } from '@/composables/use-paged-list';
import { toFileUrl, formatTime } from '@/utils/format';
import { formatCountdown, formatMoney } from '@/utils/mall';
import { afterSaleMarkText, afterSaleStatusChipClass } from '@/utils/mall-after-sale';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

/** 页签值用字符串，空串表示不传 status。 */
const tabs = [
  { label: '全部', value: '' },
  { label: '待付款', value: String(ORDER_STATUS.pendingPayment) },
  { label: '待付尾款', value: String(ORDER_STATUS.pendingFinal) },
  { label: '待发货', value: String(ORDER_STATUS.pendingShipment) },
  { label: '待收货', value: String(ORDER_STATUS.shipped) },
  { label: '已完成', value: String(ORDER_STATUS.completed) },
];

const activeTab = ref('');
/** 每秒推进一次的时钟，驱动待付款卡片倒计时。 */
const nowTick = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;
/** 倒计时归零后只触发一次刷新，用服务端返回的真实状态说话。 */
let expiredRefreshed = false;

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listOrders({
    pageIndex,
    pageSize,
    status: activeTab.value === '' ? undefined : Number(activeTab.value),
  })
);

function statusText(order: MallOrder): string {
  return ORDER_STATUS_TEXT[order.orderStatus] ?? '未知状态';
}

function statusChipClass(status: number): string {
  if (status === ORDER_STATUS.pendingPayment || status === ORDER_STATUS.pendingFinal) {
    return 'is-accent';
  }

  if (status === ORDER_STATUS.completed) {
    return 'is-outline';
  }

  if (status === ORDER_STATUS.cancelled || status === ORDER_STATUS.refunded) {
    return 'is-outline';
  }

  return 'is-warn';
}

/** 待付款与待付尾款都按 expireAt 倒计时；尾款阶段的 expireAt 即 Core 写入的尾款截止时间。 */
function countdownText(order: MallOrder): string {
  const payableStage = order.orderStatus === ORDER_STATUS.pendingPayment || order.orderStatus === ORDER_STATUS.pendingFinal;
  if (!payableStage || !order.expireAt) {
    return '';
  }

  const left = (Date.parse(order.expireAt) - nowTick.value) / 1000;
  if (left <= 0) {
    return '处理中...';
  }

  const suffix = order.orderStatus === ORDER_STATUS.pendingFinal ? ' 后尾款截止' : ' 后关闭';

  return `${formatCountdown(left)}${suffix}`;
}

async function reload(): Promise<void> {
  expiredRefreshed = false;
  await load(true).catch(() => undefined);
}

function selectTab(value: string): void {
  if (activeTab.value === value) {
    return;
  }

  activeTab.value = value;
  void reload();
}

function openOrder(id: string): void {
  navigateTo(`/pages/mall/order?id=${id}`);
}

function startTicker(): void {
  stopTicker();
  timer = setInterval(() => {
    nowTick.value = Date.now();

    const hasExpired = items.value.some(
      (order) =>
        (order.orderStatus === ORDER_STATUS.pendingPayment || order.orderStatus === ORDER_STATUS.pendingFinal) &&
        order.expireAt &&
        Date.parse(order.expireAt) <= nowTick.value
    );

    // 超时关闭由服务端 Job 执行，前端只刷新拿最终状态，不本地置为已取消。
    if (hasExpired && !expiredRefreshed) {
      expiredRefreshed = true;
      void reload();
    }
  }, 1000);
}

function stopTicker(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

onLoad((query) => {
  const preset = query?.status;
  if (preset !== undefined && tabs.some((tab) => tab.value === preset)) {
    activeTab.value = preset;
  }
});

onShow(() => {
  void reload();
  startTicker();
});

onHide(stopTicker);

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

.orders {
  padding: $hui-spacing-sm $hui-gap-page-x $hui-spacing-xl;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.order {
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

  &__item {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__img {
    width: 88rpx;
    height: 88rpx;
    margin-right: $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;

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

  &__item-qty {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__more {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-sm;
    padding-top: $hui-spacing-sm;
    border-top: $hui-hairline;
  }

  &__money {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
  }

  &__pay {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__countdown {
    display: flex;
    align-items: center;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
    background: $hui-color-warning-light;
    border-radius: $hui-radius-sm;
  }

  &__count-icon {
    margin-right: 4rpx;
  }

  /* 售后标记：文案与售后详情页同一来源，色只承担状态语义 */
  &__after {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    max-width: 240rpx;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;

    &.is-ok {
      color: $hui-color-success;
      background: $hui-color-success-light;
    }

    &.is-danger {
      color: $hui-color-danger;
      background: $hui-color-danger-light;
    }
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}
</style>
