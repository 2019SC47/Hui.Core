<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="缺少售后单标识"
      @retry="loadAfterSale"
    >
      <template v-if="detail">
        <view class="head">
          <text class="head__status">{{ afterSaleStatusText(detail.status) }}</text>
          <text class="head__hint">{{ afterSaleStatusHint(detail.status) }}</text>
        </view>

        <view class="card">
          <text class="card__title">售后信息</text>
          <view class="row">
            <text class="row__label">售后单号</text>
            <text class="row__value">{{ detail.afterSaleNo }}</text>
          </view>
          <view class="row">
            <text class="row__label">售后类型</text>
            <text class="row__value">{{ afterSaleTypeText(detail.type) }}</text>
          </view>
          <view class="row">
            <text class="row__label">退款金额</text>
            <text class="row__value row__value--amount">{{ formatMoney(detail.refundAmount) }}</text>
          </view>
          <view class="row">
            <text class="row__label">关联订单</text>
            <view class="row__value row__value--link" hover-class="hui-press" @tap="openOrder(detail.orderId)">
              <text class="row__order-no hui-ellipsis">{{ detail.orderNo }}</text>
              <text v-if="afterSaleOrderStatusText(detail.orderStatus)" class="row__order-status">
                {{ afterSaleOrderStatusText(detail.orderStatus) }}
              </text>
              <view class="hui-icon is-sm row__arrow hui-icon--chevron-right" />
            </view>
          </view>
          <!-- 商品摘要由服务端从订单项内联；订单项缺失时整行不渲染，不写「未知商品」 -->
          <view v-if="detail.firstItemName" class="row">
            <text class="row__label">退款商品</text>
            <view class="row__value row__value--item">
              <image
                v-if="detail.firstItemCover"
                class="row__thumb"
                :src="toFileUrl(detail.firstItemCover)"
                mode="aspectFill"
              />
              <view v-else class="row__thumb row__thumb--empty">
                <view class="hui-icon is-sm hui-icon--image" />
              </view>
              <text class="row__item-name hui-ellipsis">{{ detail.firstItemName }}</text>
              <text v-if="afterSaleItemSummary(detail)" class="row__item-count">
                {{ afterSaleItemSummary(detail) }}
              </text>
            </view>
          </view>
          <view class="row row--multiline">
            <text class="row__label">申请原因</text>
            <text class="row__value">{{ detail.reason }}</text>
          </view>
        </view>

        <view class="card">
          <text class="card__title">处理进度</text>
          <view v-for="(node, index) in timeline" :key="node.label" class="tl" :class="{ 'is-last': index === timeline.length - 1 }">
            <view class="tl__rail">
              <view class="tl__dot" :class="{ 'is-now': index === timeline.length - 1 }" />
              <view v-if="index !== timeline.length - 1" class="tl__line" />
            </view>
            <view class="tl__body">
              <text class="tl__label">{{ node.label }}</text>
              <text class="tl__time">{{ formatTime(node.time) }}</text>
            </view>
          </view>
        </view>

        <view v-if="detail.adminRemark" class="card">
          <text class="card__title">管理员备注</text>
          <text class="remark">{{ detail.adminRemark }}</text>
        </view>

        <view v-if="detail.refunds.length" class="card">
          <text class="card__title">退款流水</text>
          <view v-for="refund in detail.refunds" :key="refund.id" class="refund">
            <view class="refund__main">
              <text class="refund__provider">{{ refund.provider }}</text>
              <text class="refund__time">{{ formatTime(refund.refundedAt) }}</text>
            </view>
            <text class="refund__amount">{{ formatMoney(refund.amount) }}</text>
            <text v-if="refund.transactionNo" class="refund__no">流水号 {{ refund.transactionNo }}</text>
          </view>
        </view>

        <view v-if="canCancel" class="footer-space" />

        <view v-if="canCancel" class="bar">
          <view class="bar__ghost" hover-class="hui-press" @tap="cancel">取消售后</view>
        </view>
      </template>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { AFTER_SALE_STATUS, cancelAfterSale, getAfterSale, type MallAfterSaleDetail } from '@/api/mall';
import { formatTime, toFileUrl } from '@/utils/format';
import { formatMoney } from '@/utils/mall';
import {
  afterSaleItemSummary,
  afterSaleOrderStatusText,
  afterSaleStatusHint,
  afterSaleStatusText,
  afterSaleTimeline,
  afterSaleTypeText,
} from '@/utils/mall-after-sale';
import { navigateTo } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

const afterSaleId = ref('');
const detail = ref<MallAfterSaleDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const busy = ref(false);
/** 详情加载票号：重试与取消后的刷新可能重叠，只让最后一次响应落地。 */
let loadTicket = 0;

/** 服务端只允许待处理撤回到已取消，管理员通过后撤不回，按钮可见性同口径。 */
const canCancel = computed(() => detail.value?.status === AFTER_SALE_STATUS.pending);

const timeline = computed(() => (detail.value ? afterSaleTimeline(detail.value) : []));

/** silent 用于取消后的刷新：保留当前详情，不把整页切回加载态。 */
async function loadAfterSale(silent = false): Promise<void> {
  const ticket = ++loadTicket;
  if (!silent) {
    state.value = 'loading';
  }

  try {
    const data = await getAfterSale(afterSaleId.value);
    if (ticket !== loadTicket) {
      return;
    }

    detail.value = data;
    state.value = 'ready';
  } catch (error) {
    if (ticket !== loadTicket) {
      return;
    }

    if (!silent || !detail.value) {
      // 404（不存在 / 无权限）走错误态显示服务端 problem+json 文案，不跳 404 页。
      errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
      state.value = 'error';
    }
  }
}

async function cancel(): Promise<void> {
  const data = detail.value;
  if (!data || busy.value) {
    return;
  }

  // 锁在确认框之前，连点不会叠出第二个确认框，也不会重复提交取消请求。
  busy.value = true;
  try {
    const confirmed = await showConfirm(
      `确定取消售后申请 ${data.afterSaleNo} 吗？取消后不可恢复；若管理员刚刚已处理通过，将无法取消。`,
      '取消售后'
    );
    if (!confirmed) {
      return;
    }

    try {
      await cancelAfterSale(data.id);
      showToast('售后申请已取消');
    } catch (error) {
      toastError(error, '取消失败');
    }

    // 成功与失败都重拉服务端真实状态：失败可能是管理员已处理通过。
    await loadAfterSale(true);
  } finally {
    busy.value = false;
  }
}

function openOrder(orderId: string): void {
  navigateTo(`/pages/mall/order?id=${orderId}`);
}

onLoad((query) => {
  afterSaleId.value = query?.id ?? '';

  if (!afterSaleId.value) {
    state.value = 'empty';
    return;
  }

  void loadAfterSale();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding-bottom: 0;
  background: $hui-bg-color-page;
}

.head {
  padding: $hui-spacing-lg $hui-gap-page-x;
  background: $hui-color-primary;

  &__status {
    display: block;
    font-size: $hui-font-size-title;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-inverse;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: rgba(255, 255, 255, 0.85);
  }
}

.card {
  padding: $hui-spacing-base $hui-gap-page-x;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &:first-of-type {
    margin-top: -#{$hui-spacing-md};
  }

  &__title {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 64rpx;

  &--multiline {
    align-items: flex-start;
    padding: $hui-spacing-xs 0;
  }

  &__label {
    flex-shrink: 0;
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    text-align: right;
    color: $hui-text-color;

    &--amount {
      font-size: $hui-font-size-base;
      font-weight: $hui-font-weight-semibold;
    }

    &--link {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      min-height: $hui-tap-height;
    }

    &--item {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      min-width: 0;
    }
  }

  &__order-status {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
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
    text-align: right;
    color: $hui-text-color;
  }

  &__item-count {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__order-no {
    min-width: 0;
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }
}

.tl {
  display: flex;
  align-items: stretch;

  &__rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 32rpx;
    margin-right: $hui-spacing-sm;
    padding-top: 20rpx;
  }

  &__dot {
    width: 16rpx;
    height: 16rpx;
    background: $hui-text-color-disabled;
    border-radius: 50%;

    &.is-now {
      background: $hui-color-primary;
    }
  }

  &__line {
    flex: 1;
    width: 2rpx;
    margin-top: $hui-spacing-xs;
    background: $hui-border-color;
  }

  &__body {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: 1;
    min-height: 72rpx;
    padding: $hui-spacing-xs 0;
  }

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.remark {
  display: block;
  margin-top: $hui-spacing-xs;
  font-size: $hui-font-size-sm;
  line-height: $hui-line-height-base;
  color: $hui-text-color;
}

.refund {
  padding: $hui-spacing-sm 0;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__main {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__provider {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__amount {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-success;
  }

  &__no {
    display: block;
    margin-top: 4rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}

.footer-space {
  height: 160rpx;
}

.bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 192rpx;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color-strong;
    border-radius: $hui-radius-pill;
  }
}
</style>
