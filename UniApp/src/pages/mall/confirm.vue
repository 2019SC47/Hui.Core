<template>
  <view class="page">
    <state-block :state="state" :error-text="errorText" empty-text="没有可结算的商品" @retry="loadLines">
      <template v-if="lines.length">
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
          <text class="card__title">{{ isPreorder ? '预售商品' : '商品清单' }}</text>
          <view v-for="line in lines" :key="line.skuId" class="line">
            <image v-if="line.cover" class="line__img" :src="toFileUrl(line.cover)" mode="aspectFill" />
            <view v-else class="line__img line__img--empty">
              <view class="hui-icon is-md hui-icon--image" />
            </view>
            <view class="line__main">
              <text class="line__name hui-clamp-2">{{ line.name }}</text>
              <view class="line__tags">
                <text class="line__sku hui-chip">{{ line.skuName }}</text>
                <text v-if="isPreorder" class="hui-chip is-warn">预售</text>
              </view>
              <view class="line__foot">
                <text class="line__price">{{ formatMoney(linePayUnit(line)) }} × {{ line.quantity }}</text>
                <text class="line__stage">{{ isPreorder ? '定金' : '小计' }} {{ formatMoney(lineStage(line)) }}</text>
              </view>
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
            <text class="amount__label">商品总额（原价）</text>
            <text class="amount__value">{{ formatMoney(originalTotal) }}</text>
          </view>
          <view v-if="memberDiscountTotal > 0" class="amount__row">
            <text class="amount__label">会员优惠</text>
            <text class="amount__value amount__value--gain">-{{ formatMoney(memberDiscountTotal) }}</text>
          </view>
          <template v-if="isPreorder">
            <view class="amount__row">
              <text class="amount__label">折后总价</text>
              <text class="amount__value">{{ formatMoney(memberTotal) }}</text>
            </view>
            <view class="amount__row">
              <text class="amount__label">尾款（定金支付后按订单查看）</text>
              <text class="amount__value">{{ formatMoney(finalTotal) }}</text>
            </view>
          </template>
          <view class="amount__row amount__row--total">
            <text class="amount__label">应付{{ isPreorder ? '定金' : '金额' }}</text>
            <text class="amount__pay">{{ formatMoney(payableTotal) }}</text>
          </view>
          <text v-if="isPreorder" class="amount__hint">预售商品先付定金锁定名额，尾款开放时间以订单详情为准</text>
        </view>

        <view class="footer-space" />

        <view class="bar">
          <view class="bar__total">
            <text class="bar__label">应付</text>
            <text class="bar__pay">{{ formatMoney(payableTotal) }}</text>
            <text v-if="isPreorder" class="bar__stage">（定金）</text>
          </view>
          <view
            class="bar__submit"
            :class="{ 'is-busy': submitting || !address }"
            hover-class="hui-press-dark"
            @tap="submit"
          >
            {{ submitting ? '提交中' : '提交订单' }}
          </view>
        </view>
      </template>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onUnload } from '@dcloudio/uni-app';
import {
  createOrder,
  getCart,
  getProduct,
  listAddresses,
  SALE_TYPE,
  type MallAddress,
  type MallSku,
} from '@/api/mall';
import { toFileUrl } from '@/utils/format';
import { formatMoney } from '@/utils/mall';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

/** 与地址页约定的挑选事件。 */
const ADDRESS_PICKED_EVENT = 'mall:address-picked';

interface ConfirmLine {
  productId: string;
  skuId: string;
  name: string;
  skuName: string;
  cover: string | null;
  saleType: number;
  /** 原价单件。 */
  price: number;
  /** 会员单件价（预售为折后总价）。 */
  memberPrice: number;
  /** 预售定金单件。 */
  deposit: number;
  /** 预售尾款单件。 */
  finalAmount: number;
  quantity: number;
}

const mode = ref<'cart' | 'buy'>('cart');
const wantedSkuIds = ref<string[]>([]);
const wantedSaleType = ref<number>(SALE_TYPE.normal);
const buySkuId = ref('');
const buyQuantity = ref(1);

const lines = ref<ConfirmLine[]>([]);
const address = ref<MallAddress | null>(null);
const remark = ref('');
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const submitting = ref(false);

const isPreorder = computed(() => lines.value[0]?.saleType === SALE_TYPE.preorder);

const originalTotal = computed(() => lines.value.reduce((sum, line) => sum + line.price * line.quantity, 0));
/** 只把服务端下发的单件价求和，折后口径同样取服务端字段。 */
const memberTotal = computed(() => lines.value.reduce((sum, line) => sum + line.memberPrice * line.quantity, 0));
const memberDiscountTotal = computed(() => Math.max(0, memberTotal.value === originalTotal.value ? 0 : originalTotal.value - memberTotal.value));
const payableTotal = computed(() =>
  isPreorder.value
    ? lines.value.reduce((sum, line) => sum + line.deposit * line.quantity, 0)
    : memberTotal.value
);
const finalTotal = computed(() => lines.value.reduce((sum, line) => sum + line.finalAmount * line.quantity, 0));

function linePayUnit(line: ConfirmLine): number {
  return line.memberPrice;
}

function lineStage(line: ConfirmLine): number {
  return line.saleType === SALE_TYPE.preorder
    ? line.deposit * line.quantity
    : line.memberPrice * line.quantity;
}

function fullAddress(addr: MallAddress): string {
  return `${addr.province}${addr.city}${addr.district ?? ''}${addr.detail}`;
}

function buildLineFromSku(sku: MallSku, product: { id: string; name: string; cover: string | null; saleType: number }, quantity: number): ConfirmLine {
  const deposit = sku.depositAmount ?? 0;

  return {
    productId: product.id,
    skuId: sku.id,
    name: product.name,
    skuName: sku.skuName,
    cover: product.cover,
    saleType: product.saleType,
    price: sku.price,
    memberPrice: sku.memberPrice,
    deposit,
    finalAmount: sku.finalAmount ?? Math.max(0, sku.memberPrice - deposit),
    quantity,
  };
}

async function loadLines(): Promise<void> {
  state.value = 'loading';
  try {
    if (mode.value === 'cart') {
      const cart = await getCart();
      lines.value = cart
        .filter((item) => wantedSkuIds.value.includes(item.skuId) && item.saleType === wantedSaleType.value)
        .map((item) => ({
          productId: item.productId,
          skuId: item.skuId,
          name: item.productName,
          skuName: item.skuName,
          cover: item.cover,
          saleType: item.saleType,
          price: item.price,
          memberPrice: item.memberPrice,
          deposit: item.depositAmount ?? 0,
          // 购物车行没有尾款字段，按定金和折后总价拆分。
          finalAmount: item.saleType === SALE_TYPE.preorder ? Math.max(0, item.memberPrice - (item.depositAmount ?? 0)) : 0,
          quantity: item.quantity,
        }));
    } else {
      const product = await getProduct(buyProductId.value);
      const sku = product.skus.find((item) => item.id === buySkuId.value);
      lines.value = sku ? [buildLineFromSku(sku, product, buyQuantity.value)] : [];
    }

    state.value = lines.value.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function loadAddress(): Promise<void> {
  try {
    const list = await listAddresses();
    if (!address.value && list.length) {
      // 服务端默认地址排在最前。
      address.value = list[0];
    }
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

const buyProductId = ref('');

async function submit(): Promise<void> {
  if (submitting.value) {
    return;
  }

  if (!address.value) {
    showToast('先选择收货地址');
    return;
  }

  submitting.value = true;
  try {
    const orderId = await createOrder({
      addressId: address.value.id,
      remark: remark.value.trim() || null,
      items: lines.value.map((line) => ({ skuId: line.skuId, quantity: line.quantity })),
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
  buyProductId.value = query?.productId ?? '';
  buySkuId.value = query?.skuId ?? '';
  buyQuantity.value = Math.max(1, Number(query?.quantity ?? 1));

  uni.$on(ADDRESS_PICKED_EVENT, onAddressPicked);

  void Promise.all([loadLines(), loadAddress()]);
});

onUnload(() => {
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

  &__title {
    display: block;
    margin-bottom: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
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
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__stage {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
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
  }

  &__pay {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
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
