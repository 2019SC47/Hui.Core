<template>
  <view class="page">
    <state-block
      :state="pageState"
      :error-text="pageErrorText"
      :retry-text="retryText"
      empty-text="没有可结算的商品"
      @retry="handleRetry"
    >
      <template v-if="preview">
        <view class="card addr" hover-class="hui-press" @tap="pickAddress">
          <template v-if="address">
            <view class="addr__head">
              <text class="addr__name">{{ address.receiverName }}</text>
              <text class="addr__phone">{{ address.phone }}</text>
            </view>
            <text class="addr__text">{{ fullAddress(address) }}</text>
          </template>
          <view v-else class="addr__empty">
            <view class="hui-icon is-sm addr__empty-icon hui-icon--user" />
            <text>请选择收货地址</text>
          </view>
          <view class="hui-icon is-sm addr__arrow hui-icon--chevron-right" />
        </view>

        <view class="card">
          <view class="card__head">
            <text class="card__title">{{ isPreorder ? '预售商品' : '商品清单' }}</text>
            <text v-if="pending" class="card__pending">试算中</text>
          </view>

          <view v-for="line in preview.items" :key="line.skuId" class="line">
            <image v-if="line.cover" class="line__img" :src="toFileUrl(line.cover)" mode="aspectFill" />
            <view v-else class="line__img line__img--empty">
              <view class="hui-icon is-md hui-icon--image" />
            </view>
            <view class="line__main">
              <text class="line__name hui-clamp-2">{{ line.productName }}</text>
              <view class="line__tags">
                <text class="line__sku hui-chip">{{ line.skuName }}</text>
                <text v-if="isPreorder" class="hui-chip is-warn">预售</text>
                <text class="hui-chip">余 {{ line.availableStock }} 件</text>
              </view>
              <view class="line__foot">
                <view class="line__price">
                  <text class="line__pay-unit">{{ formatMoney(line.payUnitPrice) }}</text>
                  <text v-if="line.originalUnitPrice > line.payUnitPrice" class="line__origin">
                    {{ formatMoney(line.originalUnitPrice) }}
                  </text>
                </view>
                <view class="stepper">
                  <view
                    class="stepper__btn"
                    :class="{ 'is-off': line.quantity <= 1 || pending || changingSku.includes(line.skuId) }"
                    hover-class="hui-press"
                    @tap="changeQuantity(line, -1)"
                  >
                    -
                  </view>
                  <text class="stepper__num">{{ line.quantity }}</text>
                  <view
                    class="stepper__btn"
                    :class="{
                      'is-off':
                        line.quantity >= lineQuantityLimit(line) ||
                        pending ||
                        changingSku.includes(line.skuId),
                    }"
                    hover-class="hui-press"
                    @tap="changeQuantity(line, 1)"
                  >
                    +
                  </view>
                </view>
              </view>
              <text class="line__stage">
                {{ isPreorder ? '定金合计' : '小计' }} {{ formatMoney(isPreorder ? lineDepositTotal(line) : line.totalAmount) }}
              </text>
            </view>
          </view>
        </view>

        <view class="card">
          <text class="card__title">备注</text>
          <textarea
            v-model="remark"
            class="remark"
            :maxlength="200"
            placeholder="选填，给商家留言"
            placeholder-class="remark__ph"
          />
        </view>

        <view class="card">
          <text class="card__title">金额明细</text>
          <view class="amount__row">
            <text class="amount__label">会员</text>
            <text class="amount__value">{{ memberRateText(preview) }}</text>
          </view>
          <view v-for="row in amountRows" :key="row.label" class="amount__row" :class="{ 'amount__row--total': row.tone === 'total' }">
            <text class="amount__label">{{ row.label }}</text>
            <text
              class="amount__value"
              :class="{ 'amount__value--gain': row.tone === 'gain', 'amount__value--pay': row.tone === 'total' }"
            >
              {{ row.value }}
            </text>
          </view>
          <text v-if="isPreorder && finalPayWindow" class="amount__hint">尾款支付时间 {{ finalPayWindow }}</text>
          <text class="amount__note">金额与库存余量为本次试算结果，下单时服务端会再校验一次</text>
        </view>

        <view class="footer-space" />

        <view class="bar">
          <view class="bar__total">
            <text class="bar__label">应付</text>
            <text class="bar__pay">{{ formatMoney(preview.payableAmount) }}</text>
            <text v-if="isPreorder" class="bar__stage">（定金）</text>
          </view>
          <view class="bar__submit" :class="{ 'is-busy': !canSubmit }" hover-class="hui-press-dark" @tap="submit">
            {{ submitLabel }}
          </view>
        </view>
      </template>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import {
  addToCart,
  createOrder,
  getCart,
  listAddresses,
  SALE_TYPE,
  type MallAddress,
  type MallOrderPreviewItem,
  type PreviewOrderItem,
} from '@/api/mall';
import { useOrderPreview } from '@/composables/use-order-preview';
import { toFileUrl } from '@/utils/format';
import { finalPayWindowText, formatMoney } from '@/utils/mall';
import {
  buildAmountRows,
  hasSubmittablePreview,
  lineDepositTotal,
  lineQuantityLimit,
  memberRateText,
  toOrderItems,
  toPreviewItems,
} from '@/utils/mall-preview';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError, showToast } from '@/utils/ui';

/** 与地址页约定的挑选事件。 */
const ADDRESS_PICKED_EVENT = 'mall:address-picked';

type PageState = 'loading' | 'ready' | 'empty' | 'error';

const mode = ref<'cart' | 'buy'>('cart');
const wantedSkuIds = ref<string[]>([]);
const wantedSaleType = ref<number>(SALE_TYPE.normal);
const buySkuId = ref('');
const buyQuantity = ref(1);

/** 用户想结算的行集合；金额、行合并与库存余量都以服务端试算结果为准。 */
const requested = ref<PreviewOrderItem[]>([]);
const loadState = ref<'loading' | 'ready' | 'error'>('loading');
const loadError = ref('加载失败');

const address = ref<MallAddress | null>(null);
const remark = ref('');
const submitting = ref(false);
/** 数量写按 skuId 占锁：同一行请求未回来前连点不叠加，也不用一个整页锁挡住其它行。 */
const changingSku = ref<string[]>([]);
/** 清单与地址各自用票号丢弃迟到响应：重试、地址回传都可能与首屏请求重叠。 */
let linesTicket = 0;
let addressTicket = 0;

const { preview, status, errorText, pending, schedule, retry, stop } = useOrderPreview();

const isPreorder = computed(() => preview.value?.saleType === SALE_TYPE.preorder);
const amountRows = computed(() => (preview.value ? buildAmountRows(preview.value) : []));
const finalPayWindow = computed(() =>
  preview.value ? finalPayWindowText(preview.value.finalPayStartAt, preview.value.finalPayEndAt) : ''
);

/** 行集合一变就防抖重算；空集合由 composable 拦住不发请求。 */
watch(requested, (rows) => {
  schedule(toPreviewItems(rows));
});

const pageState = computed<PageState>(() => {
  if (loadState.value === 'loading') {
    return 'loading';
  }

  if (loadState.value === 'error') {
    return 'error';
  }

  if (!requested.value.length) {
    return 'empty';
  }

  // 重新试算期间保留上一轮清单可读，只有拿不到可信金额时才整页切错误态。
  if (status.value === 'error' && !preview.value) {
    return 'error';
  }

  return preview.value ? 'ready' : 'loading';
});

const pageErrorText = computed(() => (loadState.value === 'error' ? loadError.value : errorText.value));
const retryText = computed(() => (loadState.value === 'error' ? '重新加载' : '重新试算'));

/** 金额没有可信结果、正在重算、没选地址或正在提交时都不能下单。 */
const canSubmit = computed(
  () =>
    Boolean(address.value) &&
    !submitting.value &&
    !changingSku.value.length &&
    hasSubmittablePreview(preview.value, pending.value || status.value !== 'ready')
);

const submitLabel = computed(() => {
  if (submitting.value) {
    return '提交中';
  }

  if (pending.value || status.value !== 'ready' || changingSku.value.length) {
    return '试算中';
  }

  return '提交订单';
});

function fullAddress(addr: MallAddress): string {
  return `${addr.province}${addr.city}${addr.district ?? ''}${addr.detail}`;
}

async function loadLines(): Promise<void> {
  const ticket = ++linesTicket;
  loadState.value = 'loading';
  try {
    const rows =
      mode.value === 'cart'
        ? (await getCart())
            .filter((item) => wantedSkuIds.value.includes(item.skuId) && item.saleType === wantedSaleType.value)
            .map((item) => ({ skuId: item.skuId, quantity: item.quantity }))
        : [{ skuId: buySkuId.value, quantity: buyQuantity.value }];

    if (ticket !== linesTicket) {
      return;
    }

    requested.value = rows;
    loadState.value = 'ready';
    if (!rows.length) {
      // 没有行可结算时不留下上一轮的试算结果。
      schedule([]);
    }
  } catch (error) {
    if (ticket !== linesTicket) {
      return;
    }

    loadError.value = error instanceof Error && error.message ? error.message : '加载失败';
    loadState.value = 'error';
  }
}

async function loadAddress(): Promise<void> {
  const ticket = ++addressTicket;
  try {
    const list = await listAddresses();
    if (ticket !== addressTicket) {
      return;
    }

    // 用户可能已在请求期间手动挑了地址：回传值优先，默认地址不能覆盖。
    if (address.value || !list.length) {
      return;
    }

    // 服务端默认地址排在最前。
    address.value = list[0];
  } catch {
    /* 地址失败不阻塞商品清单，提交前仍可重试选择 */
  }
}

function pickAddress(): void {
  navigateTo('/pages/mall/address?select=1');
}

function onAddressPicked(picked: MallAddress): void {
  address.value = picked;
}

/**
 * 步进只改行数量，价格由随后的试算给出。
 * 购物车入口先写回购物车，避免确认后购物车里的数量和这一单不一致。
 */
async function changeQuantity(line: MallOrderPreviewItem, delta: number): Promise<void> {
  if (pending.value || changingSku.value.includes(line.skuId)) {
    return;
  }

  const next = line.quantity + delta;
  if (next < 1 || next > lineQuantityLimit(line)) {
    return;
  }

  if (mode.value === 'cart') {
    changingSku.value = [...changingSku.value, line.skuId];
    try {
      await addToCart(line.skuId, next);
    } catch (error) {
      toastError(error, '修改数量失败');
      return;
    } finally {
      changingSku.value = changingSku.value.filter((id) => id !== line.skuId);
    }
  }

  requested.value = requested.value.map((row) => (row.skuId === line.skuId ? { skuId: line.skuId, quantity: next } : row));
}

function handleRetry(): void {
  if (loadState.value === 'error') {
    void loadLines();
    return;
  }

  void retry();
}

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  if (!address.value) {
    showToast('先选择收货地址');
    return;
  }

  if (!canSubmit.value || !preview.value) {
    showToast('价格试算完成后再提交');
    return;
  }

  submitting.value = true;
  try {
    const orderId = await createOrder({
      addressId: address.value.id,
      remark: remark.value.trim() || null,
      // 提交服务端试算后的行集合：重复 sku 已合并，数量按试算口径。
      items: toOrderItems(preview.value),
    });
    uni.redirectTo({ url: `/pages/mall/order?id=${orderId}` });
  } catch (error) {
    toastError(error, '下单失败');
    submitting.value = false;
  }
}

onLoad((query) => {
  if (!requireLogin()) {
    return;
  }

  mode.value = query?.mode === 'buy' ? 'buy' : 'cart';
  wantedSaleType.value = query?.saleType === String(SALE_TYPE.preorder) ? SALE_TYPE.preorder : SALE_TYPE.normal;
  wantedSkuIds.value = (query?.skuIds ?? '').split(',').filter(Boolean);
  buySkuId.value = query?.skuId ?? '';
  buyQuantity.value = Math.min(999, Math.max(1, Number(query?.quantity ?? 1)));

  uni.$on(ADDRESS_PICKED_EVENT, onAddressPicked);

  void Promise.all([loadLines(), loadAddress()]);
});

onUnload(() => {
  stop();
  uni.$off(ADDRESS_PICKED_EVENT, onAddressPicked);
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: $hui-spacing-sm $hui-gap-page-x 0;
  background: $hui-bg-color-page;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: $hui-spacing-sm;
  }

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  /* 标题与「试算中」同排时，间距由 head 承担，标题自身不再留白 */
  &__head &__title {
    margin-bottom: 0;
  }

  &__pending {
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
  }
}

.addr {
  position: relative;

  &__head {
    display: flex;
    align-items: baseline;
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
    padding-right: $hui-spacing-lg;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__empty {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    font-size: $hui-font-size-base;
    color: $hui-color-primary-text;
  }

  &__empty-icon {
    margin-right: $hui-spacing-sm;
  }

  &__arrow {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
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

  &__tags {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-xs;
  }

  &__sku {
    max-width: 60%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    margin-right: $hui-spacing-xs;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: $hui-spacing-xs;
  }

  &__price {
    display: flex;
    align-items: baseline;
    min-width: 0;
  }

  &__pay-unit {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &__origin {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-decoration: line-through;
    color: $hui-text-color-placeholder;
  }

  &__stage {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.stepper {
  display: flex;
  align-items: center;

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64rpx;
    height: 64rpx;
    font-size: $hui-font-size-md;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;

    &.is-off {
      color: $hui-text-color-disabled;
    }
  }

  &__num {
    min-width: 72rpx;
    font-size: $hui-font-size-sm;
    text-align: center;
  }
}

.remark {
  width: 100%;
  height: 140rpx;
  padding: $hui-spacing-sm;
  font-size: $hui-font-size-sm;
  line-height: $hui-line-height-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-base;
  box-sizing: border-box;

  &__ph {
    color: $hui-text-color-placeholder;
  }
}

.amount {
  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 64rpx;

    &--total {
      border-top: $hui-hairline;
      margin-top: $hui-spacing-xs;
      padding-top: $hui-spacing-xs;
    }
  }

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    font-size: $hui-font-size-sm;
    color: $hui-text-color;

    &--gain {
      color: $hui-color-success;
    }

    &--pay {
      font-size: $hui-font-size-lg;
      font-weight: $hui-font-weight-semibold;
      color: $hui-color-primary-text;
    }
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
  }

  &__note {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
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
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__total {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: baseline;
  }

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__pay {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__stage {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__submit {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: $hui-tap-height;
    min-width: 240rpx;
    padding: 0 $hui-spacing-lg;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &.is-busy {
      background: $hui-text-color-disabled;
    }
  }
}
</style>
