<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="订单不存在"
      @retry="loadOrder"
    >
      <template v-if="order">
        <view class="status" :class="{ 'status--done': order.orderStatus === ORDER_STATUS.completed, 'status--off': order.orderStatus === ORDER_STATUS.cancelled }">
          <text class="status__text">{{ statusText }}</text>
          <text class="status__hint">{{ statusHint }}</text>
          <view v-if="countdown" class="status__countdown">
            <view class="hui-icon is-sm status__clock hui-icon--clock is-inverse" />
            <text>{{ countdown }}{{ countdownSuffix }}</text>
          </view>
        </view>

        <view class="card addr">
          <view class="addr__head">
            <text class="addr__label hui-chip is-accent">收货</text>
            <text class="addr__name">{{ order.receiverName }}</text>
            <text class="addr__phone">{{ order.receiverPhone }}</text>
          </view>
          <text class="addr__text">{{ order.receiverAddress }}</text>
        </view>

        <view v-if="preorderSteps" class="card steps">
          <view v-for="(step, index) in preorderSteps" :key="step" class="steps__item">
            <view class="steps__dot" :class="{ 'is-on': index <= currentStep }">
              <text class="steps__num">{{ index + 1 }}</text>
            </view>
            <text class="steps__label" :class="{ 'is-on': index === currentStep, 'is-done': index < currentStep }">{{ step }}</text>
          </view>
        </view>

        <view class="card">
          <text class="card__title">商品</text>
          <view v-for="item in order.items" :key="item.skuId" class="line">
            <image v-if="item.cover" class="line__img" :src="toFileUrl(item.cover)" mode="aspectFill" @tap.stop="openProduct(item.productId)" />
            <view v-else class="line__img line__img--empty" @tap.stop="openProduct(item.productId)">
              <view class="hui-icon is-md hui-icon--image" />
            </view>
            <view class="line__main">
              <text class="line__name hui-clamp-2">{{ item.productName }}</text>
              <text class="line__sku hui-chip">{{ item.skuName }}</text>
              <view class="line__foot">
                <view class="line__prices">
                  <text class="line__unit">{{ formatMoney(item.unitPrice) }} × {{ item.quantity }}</text>
                  <text v-if="item.discountAmount > 0" class="line__origin">{{ formatMoney(item.originalUnitPrice) }}</text>
                </view>
                <text class="line__total">{{ formatMoney(item.totalAmount) }}</text>
              </view>
              <view v-if="item.depositAmount != null" class="line__stages">
                <text class="line__stage">定金 {{ formatMoney(item.depositAmount * item.quantity) }}</text>
                <text v-if="item.finalAmount != null" class="line__stage">尾款 {{ formatMoney(item.finalAmount * item.quantity) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view class="card">
          <text class="card__title">金额明细</text>
          <view class="amount__row">
            <text class="amount__label">商品总额（原价）</text>
            <text class="amount__value">{{ formatMoney(order.originalAmount) }}</text>
          </view>
          <view class="amount__row">
            <text class="amount__label">会员优惠{{ memberLevelText }}</text>
            <text class="amount__value amount__value--gain">
              {{ order.memberDiscountAmount > 0 ? `-${formatMoney(order.memberDiscountAmount)}` : formatMoney(0) }}
            </text>
          </view>
          <view class="amount__row">
            <text class="amount__label">订单总价</text>
            <text class="amount__value">{{ formatMoney(order.totalAmount) }}</text>
          </view>
          <view v-if="order.paidAmount > 0" class="amount__row">
            <text class="amount__label">已支付</text>
            <text class="amount__value">{{ formatMoney(order.paidAmount) }}</text>
          </view>
          <view class="amount__row amount__row--total">
            <text class="amount__label">{{ stagePayLabel }}</text>
            <text class="amount__pay">{{ formatMoney(order.payableAmount) }}</text>
          </view>
          <text v-if="order.orderStatus === ORDER_STATUS.pendingFinal && finalWindowText" class="amount__window">
            尾款支付时间 {{ finalWindowText }}
          </text>
        </view>

        <view v-if="order.delivery" class="card">
          <text class="card__title">物流</text>
          <view class="amount__row">
            <text class="amount__label">快递公司</text>
            <text class="amount__value">{{ order.delivery.company }}</text>
          </view>
          <view class="amount__row">
            <text class="amount__label">运单号</text>
            <text class="amount__value">{{ order.delivery.trackingNo }}</text>
          </view>
          <view class="amount__row">
            <text class="amount__label">发货时间</text>
            <text class="amount__value">{{ formatTime(order.delivery.shippedAt) }}</text>
          </view>
          <view v-if="trackingUrl" class="amount__row" hover-class="hui-press" @tap="openTracking">
            <text class="amount__label">物流跟踪</text>
            <text class="amount__link">查看物流轨迹</text>
          </view>
          <text v-else-if="companiesFailed && order.delivery.deliveryCompanyId" class="track-hint">
            物流跟踪地址没有加载成功，运单号仍可交给承运商查询。
          </text>
        </view>

        <view class="card info">
          <view class="amount__row">
            <text class="amount__label">订单号</text>
            <text class="amount__value">{{ order.orderNo }}</text>
          </view>
          <view class="amount__row">
            <text class="amount__label">下单时间</text>
            <text class="amount__value">{{ formatTime(order.createdAt) }}</text>
          </view>
          <view v-if="order.remark" class="amount__row">
            <text class="amount__label">备注</text>
            <text class="amount__value">{{ order.remark }}</text>
          </view>
        </view>

        <view class="footer-space" />

        <view v-if="showActions" class="bar">
          <view v-if="canCancel" class="bar__ghost" hover-class="hui-press" @tap="cancel">取消订单</view>
          <view
            v-if="afterSaleProcessing"
            class="bar__ghost"
            hover-class="hui-press"
            @tap="openActiveAfterSale"
          >
            售后处理中
          </view>
          <view
            v-else-if="canApplyAfter"
            class="bar__ghost"
            hover-class="hui-press"
            @tap="openAfterSaleSheet"
          >
            申请售后
          </view>
          <view
            v-if="canPay"
            class="bar__main"
            :class="{ 'is-off': payBlocked }"
            :hover-class="payBlocked ? '' : 'hui-press-dark'"
            @tap="pay"
          >
            {{ payButtonText }}
          </view>
          <view v-if="canComplete" class="bar__main" hover-class="hui-press-dark" @tap="complete">确认收货</view>
        </view>
      </template>
    </state-block>

    <view v-if="afterSaleVisible" class="sheet-mask" @tap="closeAfterSale">
      <view class="sheet" @tap.stop>
        <text class="sheet__title">申请售后</text>
        <view class="sheet__info">
          <view class="srow">
            <text class="srow__label">订单号</text>
            <text class="srow__value hui-ellipsis">{{ order?.orderNo }}</text>
          </view>
          <view class="srow">
            <text class="srow__label">售后类型</text>
            <text class="srow__value">{{ afterSaleTypeShow }}</text>
          </view>
          <view class="srow">
            <text class="srow__label">可退金额</text>
            <text class="srow__value srow__value--amount">{{ formatMoney(refundableShow) }}</text>
          </view>
        </view>
        <text class="sheet__note">售后按整单全额退款，类型与金额由订单状态确定，不可修改。</text>
        <textarea
          v-model="afterSaleReason"
          class="reason"
          :maxlength="500"
          placeholder="请说明申请售后的原因"
          placeholder-class="reason__ph"
        />
        <view class="reason__foot">
          <text v-if="afterSaleReasonError" class="reason__error">{{ afterSaleReasonError }}</text>
          <text class="reason__count">{{ afterSaleReason.length }}/500</text>
        </view>

        <view class="sheet__ops">
          <view class="sheet__ghost" hover-class="hui-press" @tap="closeAfterSale">取消</view>
          <view
            class="sheet__save"
            :class="{ 'is-busy': afterSaleSubmitting }"
            hover-class="hui-press-dark"
            @tap="submitAfterSale"
          >
            {{ afterSaleSubmitting ? '提交中' : '提交申请' }}
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onShow } from '@dcloudio/uni-app';
import {
  cancelOrder,
  completeOrder,
  createAfterSale,
  getDeliveryCompanies,
  getOrder,
  ORDER_STATUS,
  ORDER_STATUS_TEXT,
  paySimulated,
  payWithBalance,
  type MallDeliveryCompany,
  type MallOrderDetail,
} from '@/api/mall';
import { buildTrackingUrl } from '@/utils/mall-tracking';
import { getMemberAccount } from '@/api/member';
import { ApiError } from '@/api/types';
import { formatTime, toFileUrl } from '@/utils/format';
import { discountText, finalPayWindowText, formatCountdown, formatMoney } from '@/utils/mall';
import {
  orderPayActionText,
  orderPayClosedTip,
  orderPayRemainingSeconds,
  resolveOrderPayWindow,
} from '@/utils/mall-pay';
import {
  afterSaleTypeText,
  canApplyAfterSale,
  deriveAfterSaleType,
  hasActiveAfterSale,
  refundableAmount,
  validateAfterSaleReason,
} from '@/utils/mall-after-sale';
import { navigateTo } from '@/utils/navigate';
import { showConfirm, toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

const orderId = ref('');
const order = ref<MallOrderDetail | null>(null);
const companies = ref<MallDeliveryCompany[]>([]);
const companiesFailed = ref(false);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const busy = ref(false);

const afterSaleVisible = ref(false);
const afterSaleReason = ref('');
const afterSaleReasonError = ref('');
const afterSaleSubmitting = ref(false);

const nowTick = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;
let expiredRefreshed = false;
let firstShown = true;

const canPay = computed(() => {
  const data = order.value;
  if (!data) {
    return false;
  }

  return (data.orderStatus === ORDER_STATUS.pendingPayment || data.orderStatus === ORDER_STATUS.pendingFinal) && data.payableAmount > 0;
});
const canCancel = computed(() => order.value?.orderStatus === ORDER_STATUS.pendingPayment);
const canComplete = computed(() => order.value?.orderStatus === ORDER_STATUS.shipped);

/** 售后入口：有处理中的售后只显示状态入口，否则按服务端同口径判断能否申请。 */
const canApplyAfter = computed(() => (order.value ? canApplyAfterSale(order.value) : false));
const afterSaleProcessing = computed(() => (order.value ? hasActiveAfterSale(order.value) : false));
const showActions = computed(
  () => canPay.value || canCancel.value || canComplete.value || canApplyAfter.value || afterSaleProcessing.value
);

const afterSaleTypeShow = computed(() => {
  const data = order.value;
  const type = data ? deriveAfterSaleType(data.orderStatus) : null;

  return type == null ? '' : afterSaleTypeText(type);
});

const refundableShow = computed(() => (order.value ? refundableAmount(order.value) : 0));

const statusText = computed(() => (order.value ? ORDER_STATUS_TEXT[order.value.orderStatus] ?? '未知状态' : ''));

/** 支付窗口按服务端下发的截止时间判定，随计时器重建；按钮只作提示性禁用，最终以服务端校验兜底。 */
const payWindow = computed(() =>
  order.value ? resolveOrderPayWindow(order.value, nowTick.value) : { closed: false, notStarted: false }
);

const payBlocked = computed(() => payWindow.value.closed || payWindow.value.notStarted);

const statusHint = computed(() => {
  switch (order.value?.orderStatus) {
    case ORDER_STATUS.pendingPayment:
      return '请在倒计时结束前完成支付，超时订单将自动关闭并释放库存';
    case ORDER_STATUS.pendingFinal: {
      if (payWindow.value.notStarted) {
        return `尚未到尾款支付时间${finalWindowText.value ? `（${finalWindowText.value}）` : ''}。`;
      }
      if (payWindow.value.closed) {
        return '尾款支付时间已结束，请刷新订单状态。';
      }
      if (finalWindowText.value) {
        return `尾款支付时间 ${finalWindowText.value}，尾款支付后等待发货`;
      }

      return '尾款进行中，尾款支付后等待发货';
    }
    case ORDER_STATUS.pendingShipment:
      return '商家正在备货，请耐心等待发货';
    case ORDER_STATUS.shipped:
      return '包裹已发出，收到无误后请确认收货';
    case ORDER_STATUS.completed:
      return '订单已完成，感谢支持';
    case ORDER_STATUS.cancelled:
      return '订单已取消，锁定的库存已释放';
    default:
      return '';
  }
});

/** 待付款与待付尾款共用同一截止口径：尾款阶段优先 expireAt，缺失时才看订单级尾款窗口。 */
const countdown = computed(() => {
  const data = order.value;
  const left = data ? orderPayRemainingSeconds(data, nowTick.value) : null;
  if (left == null) {
    return '';
  }

  return left > 0 ? formatCountdown(left) : '00:00';
});

const countdownSuffix = computed(() =>
  order.value?.orderStatus === ORDER_STATUS.pendingFinal ? ' 后尾款截止' : ' 后订单自动关闭'
);

const finalWindowText = computed(() => {
  const data = order.value;

  return data ? finalPayWindowText(data.finalPayStartAt, data.finalPayEndAt) : '';
});

const payButtonText = computed(() => {
  const data = order.value;
  if (!data) {
    return '';
  }

  const label = orderPayActionText(data.orderStatus, payWindow.value);

  return payBlocked.value ? label : `${label} ${formatMoney(data.payableAmount)}`;
});

const isPreorder = computed(() => {
  const data = order.value;
  if (!data) {
    return false;
  }

  return data.items.some((item) => item.depositAmount != null) && data.preorderStatus > 0;
});

/** 预售步骤条只画流程，阶段推进全部以服务端状态为准。 */
const preorderSteps = computed(() => (isPreorder.value ? ['付定金', '付尾款', '发货', '收货完成'] : null));

const currentStep = computed(() => {
  const data = order.value;
  if (!data) {
    return 0;
  }

  if (data.orderStatus >= ORDER_STATUS.completed) {
    return 4;
  }

  if (data.orderStatus === ORDER_STATUS.shipped) {
    return 3;
  }

  if (data.orderStatus === ORDER_STATUS.pendingShipment) {
    return 2;
  }

  return data.orderStatus === ORDER_STATUS.pendingFinal ? 1 : 0;
});

const memberLevelText = computed(() => {
  const data = order.value;
  if (!data) {
    return '';
  }

  const rate = discountText(data.memberDiscountRate);

  return `（${data.memberLevel === 'super' ? '超级会员' : '普通会员'}${rate ? ` · ${rate}` : ''}）`;
});

const stagePayLabel = computed(() => {
  const data = order.value;
  if (!data) {
    return '待付';
  }

  if (data.orderStatus === ORDER_STATUS.pendingFinal) {
    return '待付尾款';
  }

  if (data.orderStatus === ORDER_STATUS.pendingPayment && isPreorder.value) {
    return '应付定金';
  }

  if (data.orderStatus === ORDER_STATUS.cancelled) {
    return '待付';
  }

  return '应付金额';
});

const trackingUrl = computed(() => {
  const delivery = order.value?.delivery;
  if (!delivery?.deliveryCompanyId) {
    return null;
  }
  const company = companies.value.find((item) => item.id === delivery.deliveryCompanyId);
  return buildTrackingUrl(company?.trackingUrlTemplate, delivery.trackingNo);
});

function openTracking(): void {
  const url = trackingUrl.value;
  if (!url) {
    return;
  }
  // #ifdef H5
  window.open(url, '_blank');
  // #endif
  // #ifndef H5
  uni.setClipboardData({
    data: url,
    success: () => showToast('跟踪链接已复制，请在浏览器中打开'),
  });
  // #endif
}

async function loadOrder(): Promise<void> {
  state.value = 'loading';
  companiesFailed.value = false;
  try {
    const detail = await getOrder(orderId.value);
    order.value = detail;
    const companyId = detail.delivery?.deliveryCompanyId;
    if (!companyId) {
      companies.value = [];
    } else {
      try {
        companies.value = await getDeliveryCompanies();
      } catch {
        companies.value = [];
        companiesFailed.value = true;
      }
    }
    state.value = 'ready';
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = order.value ? 'ready' : 'error';
  }
}

/** 支付前展示当前余额与应付金额；余额不足等错误仍以服务端返回文案为准。 */
async function pay(): Promise<void> {
  const data = order.value;
  if (!data || busy.value) {
    return;
  }

  if (payWindow.value.closed) {
    showToast(orderPayClosedTip(data.orderStatus));
    return;
  }

  if (payWindow.value.notStarted) {
    showToast('尚未到尾款支付时间。');
    return;
  }

  // 锁在下拉选择与余额查询之前，避免连点开两次支付流程、发出两笔支付请求。
  busy.value = true;
  try {
    const method = await choosePayMethod();
    if (!method) {
      return;
    }

    if (method === 'balance') {
      const account = await getMemberAccount();
      const confirmed = await showConfirm(
        `当前余额 ${formatMoney(account.balance)}，本单应付 ${formatMoney(data.payableAmount)}。确认使用余额支付？`,
        '余额支付'
      );
      if (!confirmed) {
        return;
      }

      await payWithBalance(data.id);
    } else {
      const confirmed = await showConfirm(
        `模拟支付只把订单标记为已支付并留下一笔支付记录，不扣余额也不发起真实扣款。本单金额 ${formatMoney(data.payableAmount)}。`,
        '模拟支付'
      );
      if (!confirmed) {
        return;
      }

      await paySimulated(data.id);
    }

    showToast('支付成功', 'success');
    await loadOrder();
  } catch (error) {
    toastError(error, '支付失败');
    // 支付被拒时状态可能已被服务端推进（如超时关闭），刷新取真实状态。
    await loadOrder();
  } finally {
    busy.value = false;
  }
}

/** 服务端只开了两个支付出口：pay-balance 扣余额，pay-simulated 记一笔 simulated 流水；没有真实渠道就不给「微信支付」这类入口。 */
type PayMethod = 'balance' | 'simulated';

function choosePayMethod(): Promise<PayMethod | null> {
  return new Promise((resolve) => {
    uni.showActionSheet({
      itemList: ['余额支付', '模拟支付（不产生真实扣款）'],
      success: (res) => resolve(res.tapIndex === 0 ? 'balance' : 'simulated'),
      fail: () => resolve(null),
    });
  });
}

async function cancel(): Promise<void> {
  const data = order.value;
  if (!data || busy.value) {
    return;
  }

  // 锁在确认框之前，连点不会叠出第二个确认框，也不会重复提交取消请求。
  busy.value = true;
  try {
    if (!(await showConfirm('取消后锁定的库存会释放，已付金额按退款处理。', '取消订单'))) {
      return;
    }

    await cancelOrder(data.id);
    showToast('订单已取消');
    await loadOrder();
  } catch (error) {
    toastError(error, '取消失败');
    await loadOrder();
  } finally {
    busy.value = false;
  }
}

async function complete(): Promise<void> {
  const data = order.value;
  if (!data || busy.value) {
    return;
  }

  busy.value = true;
  try {
    if (!(await showConfirm('确认已收到全部商品？'))) {
      return;
    }

    await completeOrder(data.id);
    showToast('已确认收货');
    await loadOrder();
  } catch (error) {
    toastError(error, '操作失败');
    await loadOrder();
  } finally {
    busy.value = false;
  }
}

function openProduct(productId: string): void {
  navigateTo(`/pages/mall/product?id=${productId}`);
}

function openAfterSaleSheet(): void {
  afterSaleReason.value = '';
  afterSaleReasonError.value = '';
  afterSaleVisible.value = true;
}

function closeAfterSale(): void {
  afterSaleVisible.value = false;
}

async function submitAfterSale(): Promise<void> {
  const data = order.value;
  if (!data || afterSaleSubmitting.value) {
    return;
  }

  const invalid = validateAfterSaleReason(afterSaleReason.value);
  if (invalid) {
    afterSaleReasonError.value = invalid;
    return;
  }

  afterSaleSubmitting.value = true;
  try {
    // 金额与类型由服务端按订单推导，客户端只提交原因；data 是售后单 id 字符串。
    const newId = await createAfterSale(data.id, afterSaleReason.value.trim());
    afterSaleVisible.value = false;
    showToast('售后申请已提交');
    navigateTo(`/pages/mall/after-sale?id=${newId}`);
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    afterSaleSubmitting.value = false;
  }
}

/** 订单行内联最新售后 id（Core 022000 回复）：有 id 直接进详情，没有才退到售后记录列表。 */
function openActiveAfterSale(): void {
  const data = order.value;
  if (!data) {
    return;
  }

  if (data.afterSaleId) {
    navigateTo(`/pages/mall/after-sale?id=${data.afterSaleId}`);
    return;
  }

  navigateTo('/pages/mall/after-sales');
}

function startTicker(): void {
  stopTicker();
  timer = setInterval(() => {
    nowTick.value = Date.now();

    // 待付款与待付尾款共用同一截止口径；到期只刷新取服务端最终状态，超时关闭由服务端 Job 执行。
    const left = order.value ? orderPayRemainingSeconds(order.value, nowTick.value) : null;

    if (left != null && left <= 0 && !expiredRefreshed) {
      expiredRefreshed = true;
      void loadOrder();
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
  orderId.value = query?.id ?? '';

  if (!orderId.value) {
    state.value = 'empty';
    return;
  }

  void loadOrder();
});

onShow(() => {
  if (firstShown) {
    firstShown = false;
  } else if (order.value) {
    void loadOrder();
  }

  startTicker();
});

onHide(stopTicker);
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding-bottom: 0;
  background: $hui-bg-color-page;
}

.status {
  padding: $hui-spacing-lg $hui-gap-page-x;
  background: $hui-color-primary;

  &--done {
    background: $hui-color-success;
  }

  &--off {
    background: $hui-text-color-secondary;
  }

  &__text {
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

  &__countdown {
    display: inline-flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
    padding: 0 $hui-spacing-sm;
    height: 56rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: rgba(255, 255, 255, 0.18);
    border-radius: $hui-radius-pill;
  }

  &__clock {
    margin-right: $hui-spacing-xs;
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

.addr {
  &__head {
    display: flex;
    align-items: center;
  }

  &__label {
    margin-right: $hui-spacing-sm;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__phone {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__text {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}

.steps {
  display: flex;
  justify-content: space-between;
  padding-top: $hui-spacing-md;
  padding-bottom: $hui-spacing-md;

  &__item {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
  }

  &__dot {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48rpx;
    height: 48rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-subtle;
    border-radius: 50%;

    &.is-on {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }
  }

  &__label {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;

    &.is-on {
      font-weight: $hui-font-weight-medium;
      color: $hui-color-primary-text;
    }

    &.is-done {
      color: $hui-text-color;
    }
  }
}

.line {
  display: flex;
  align-items: flex-start;
  padding: $hui-spacing-sm 0;
  border-bottom: $hui-hairline;

  &:last-child {
    border-bottom: none;
  }

  &__img {
    width: 128rpx;
    height: 128rpx;
    margin-right: $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-base;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__sku {
    margin-top: $hui-spacing-xs;
    max-width: 70%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-xs;
  }

  &__prices {
    display: flex;
    align-items: baseline;
  }

  &__unit {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__origin {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-decoration: line-through;
    color: $hui-text-color-placeholder;
  }

  &__total {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__stages {
    display: flex;
    margin-top: $hui-spacing-xs;
  }

  &__stage {
    margin-right: $hui-spacing-md;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
  }
}

.amount {
  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 64rpx;

    &--total {
      margin-top: $hui-spacing-xs;
      padding-top: $hui-spacing-xs;
      border-top: $hui-hairline;
    }
  }

  &__label {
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

    &--gain {
      color: $hui-color-success;
    }
  }

  &__pay {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__link {
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
  }

  &__window {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
  }
}

.track-hint {
  display: block;
  margin-top: $hui-spacing-xs;
  font-size: $hui-font-size-xs;
  line-height: $hui-line-height-base;
  color: $hui-text-color-secondary;
}

.info {
  margin-bottom: 0;
}

.footer-space {
  height: 200rpx;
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
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border: 2rpx solid $hui-border-color-strong;
    border-radius: $hui-radius-pill;
  }

  &__main {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    min-width: 260rpx;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &.is-off {
      background: $hui-text-color-disabled;
    }
  }
}

.sheet-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 30;
  display: flex;
  align-items: flex-end;
  background: rgba(26, 28, 33, 0.45);
}

.sheet {
  width: 100%;
  max-height: 85vh;
  overflow-y: auto;
  padding: $hui-spacing-md $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-md} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-radius: $hui-radius-xl $hui-radius-xl 0 0;
  box-shadow: $hui-shadow-pop;

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__note {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__ops {
    display: flex;
    margin-top: $hui-spacing-md;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-pill;
  }

  &__save {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &.is-busy {
      background: $hui-color-primary-dark;
    }
  }
}

.srow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 64rpx;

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
  }
}

.reason {
  width: 100%;
  height: 200rpx;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-sm;
  font-size: $hui-font-size-sm;
  line-height: $hui-line-height-base;
  color: $hui-text-color;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-base;
  box-sizing: border-box;

  &__ph {
    color: $hui-text-color-placeholder;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-xs;
  }

  &__error {
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
  }

  &__count {
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}
</style>
