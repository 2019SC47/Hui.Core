<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="商品不存在或已下架"
      @retry="loadProduct"
    >
      <template v-if="product">
        <image
          v-if="product.cover"
          class="cover"
          :src="toFileUrl(product.cover)"
          mode="aspectFill"
        />
        <view v-else class="cover cover--empty">
          <view class="hui-icon is-lg hui-icon--image" />
        </view>

        <view class="summary">
          <view class="summary__price">
            <text class="summary__now">{{ formatMoney(displayMemberPrice) }}</text>
            <text v-if="displayOriginalPrice > displayMemberPrice" class="summary__origin">
              {{ formatMoney(displayOriginalPrice) }}
            </text>
            <text v-if="memberDiscount" class="summary__discount hui-chip is-accent is-pill">{{ memberDiscount }}</text>
            <text v-if="product.saleType === SALE_TYPE.preorder" class="summary__sale hui-chip is-warn">预售</text>
            <text v-else-if="product.isNew" class="summary__sale hui-chip is-pill">新品</text>
          </view>
          <text class="summary__name">{{ product.name }}</text>
          <text v-if="product.subtitle" class="summary__subtitle">{{ product.subtitle }}</text>
          <view class="summary__meta">
            <text class="summary__meta-item">已售 {{ product.soldCount }}</text>
            <text class="summary__meta-item">库存 {{ displayStock }}</text>
            <text v-if="product.categoryName" class="summary__meta-item">{{ product.categoryName }}</text>
            <text v-if="product.ipName" class="summary__meta-item">{{ product.ipName }}</text>
          </view>

          <view class="sku-line" hover-class="hui-press" @tap="openSheet('cart')">
            <text class="sku-line__label">已选</text>
            <text class="sku-line__value hui-ellipsis">{{ selectedText }}</text>
            <view class="hui-icon is-sm sku-line__arrow hui-icon--chevron-down" />
          </view>

          <view v-if="product.saleType === SALE_TYPE.preorder && selectedSku" class="preorder">
            <view class="preorder__row">
              <text class="preorder__label">定金</text>
              <text class="preorder__value">{{ formatMoney(selectedSku.depositAmount ?? 0) }}</text>
            </view>
            <view class="preorder__row">
              <text class="preorder__label">尾款</text>
              <text class="preorder__value">{{ formatMoney(selectedSku.finalAmount ?? 0) }}</text>
            </view>
            <view v-if="finalPayText" class="preorder__row">
              <text class="preorder__label">尾款时间</text>
              <text class="preorder__value">{{ finalPayText }}</text>
            </view>
            <text class="preorder__hint">先付定金锁定名额，尾款开放后再支付剩余金额</text>
          </view>
        </view>

        <view class="detail">
          <text class="detail__title">商品详情</text>
          <view v-if="paragraphs.length" class="detail__content">
            <text v-for="(paragraph, index) in paragraphs" :key="index" class="detail__p">{{ paragraph }}</text>
          </view>
          <text v-else class="detail__empty">商家还没有填写详情</text>
        </view>

        <view class="footer-space" />

        <view class="action-bar">
          <view class="action-bar__icon" hover-class="hui-press" @tap="onFavorite">
            <view class="hui-icon hui-icon--collect" :class="{ 'is-on': product.favorited }" />
            <text class="action-bar__icon-text">{{ product.favorited ? '已收藏' : '收藏' }}</text>
          </view>
          <view class="action-bar__ghost" hover-class="hui-press" @tap="openSheet('cart')">加入购物车</view>
          <view class="action-bar__main" hover-class="hui-press-dark" @tap="openSheet('buy')">
            {{ product.saleType === SALE_TYPE.preorder ? '付定金购买' : '立即购买' }}
          </view>
        </view>
      </template>
    </state-block>

    <view v-if="sheetVisible" class="sheet-mask" @tap="closeSheet">
      <view class="sheet" @tap.stop>
        <view class="sheet__head">
          <text class="sheet__title">{{ intent === 'buy' ? '选择规格购买' : '加入购物车' }}</text>
          <view class="sheet__close" hover-class="hui-press" @tap="closeSheet">
            <view class="hui-icon is-sm hui-icon--close" />
          </view>
        </view>

        <view class="sheet__preview">
          <image v-if="previewSku && product?.cover" class="sheet__img" :src="toFileUrl(product.cover)" mode="aspectFill" />
          <view class="sheet__pricebox">
            <text class="sheet__price">{{ formatMoney(previewMemberPrice) }}</text>
            <text v-if="previewStockText" class="sheet__stock">{{ previewStockText }}</text>
            <text v-if="previewDepositText" class="sheet__deposit">{{ previewDepositText }}</text>
          </view>
        </view>

        <view v-for="key in specKeys" :key="key" class="spec">
          <text class="spec__label">{{ key }}</text>
          <view class="spec__values">
            <view
              v-for="value in specValuesMap[key]"
              :key="value"
              class="spec__value"
              :class="{ 'is-on': specSelected[key] === value }"
              hover-class="hui-press"
              @tap="selectSpec(key, value)"
            >
              {{ value }}
            </view>
          </view>
        </view>

        <view v-if="!specKeys.length && product" class="spec">
          <text class="spec__label">规格</text>
          <view class="spec__values">
            <view
              v-for="sku in product.skus"
              :key="sku.id"
              class="spec__value"
              :class="{ 'is-on': previewSku?.id === sku.id }"
              hover-class="hui-press"
              @tap="pickSku(sku)"
            >
              {{ sku.skuName }}
            </view>
          </view>
        </view>

        <view class="qty">
          <text class="qty__label">数量</text>
          <view class="qty__stepper">
            <view class="qty__btn" :class="{ 'is-off': sheetQty <= 1 }" hover-class="hui-press" @tap="changeQty(-1)">-</view>
            <text class="qty__num">{{ sheetQty }}</text>
            <view
              class="qty__btn"
              :class="{ 'is-off': sheetQty >= (previewSku?.availableStock ?? 0) }"
              hover-class="hui-press"
              @tap="changeQty(1)"
            >
              +
            </view>
          </view>
        </view>

        <view
          class="sheet__confirm"
          :class="{ 'sheet__confirm--busy': submitting || !previewSku || previewSku.availableStock <= 0 }"
          hover-class="hui-press-dark"
          @tap="confirmSheet"
        >
          {{ !previewSku || previewSku.availableStock <= 0 ? '暂时缺货' : submitting ? '处理中' : '确定' }}
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import {
  addToCart,
  getCart,
  getProduct,
  SALE_TYPE,
  toggleFavorite,
  type MallProductDetail,
  type MallSku,
} from '@/api/mall';
import { ApiError } from '@/api/types';
import { toFileUrl } from '@/utils/format';
import { discountText, finalPayWindowText, formatMoney, parseSpecValues, specSummary } from '@/utils/mall';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

const productId = ref('');
const product = ref<MallProductDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const selectedSku = ref<MallSku | null>(null);

const sheetVisible = ref(false);
const intent = ref<'cart' | 'buy'>('cart');
const sheetQty = ref(1);
const submitting = ref(false);
/** 弹层内实时选中的规格，确认后同步回 selectedSku。 */
const specSelected = ref<Record<string, string>>({});
const previewSku = ref<MallSku | null>(null);

let firstShown = true;

const displaySku = computed(() => selectedSku.value ?? product.value?.skus[0] ?? null);
const displayMemberPrice = computed(() =>
  displaySku.value ? displaySku.value.memberPrice : product.value?.minMemberPrice ?? 0
);
const displayOriginalPrice = computed(() =>
  displaySku.value ? displaySku.value.originalPrice ?? displaySku.value.price : product.value?.minPrice ?? 0
);
const displayStock = computed(() => displaySku.value?.availableStock ?? 0);

const memberDiscount = computed(() => {
  const sku = displaySku.value;

  return discountText(sku ? sku.memberDiscountRate : product.value?.memberDiscountRate ?? 1);
});

const selectedText = computed(() => {
  const sku = displaySku.value;
  if (!sku) {
    return '请选择规格';
  }

  return `${specSummary(sku)} × 1 起`;
});

const finalPayText = computed(() => {
  const sku = selectedSku.value;

  return sku ? finalPayWindowText(sku.finalPayStart, sku.finalPayEnd) : '';
});

const paragraphs = computed(() => product.value?.detailContent?.split(/\n{2,}/).filter(Boolean) ?? []);

/** 规格维度按 SKU 出现顺序聚合；解析失败的 SKU 不进入规格组。 */
const specGroups = computed(() => {
  const groups = new Map<string, string[]>();
  for (const sku of product.value?.skus ?? []) {
    const spec = parseSpecValues(sku);
    if (!spec) {
      continue;
    }

    for (const [key, value] of Object.entries(spec)) {
      const list = groups.get(key) ?? [];
      if (!list.includes(value)) {
        list.push(value);
      }
      groups.set(key, list);
    }
  }

  return groups;
});

const specKeys = computed(() => [...specGroups.value.keys()]);

const specValuesMap = computed(() => {
  const map: Record<string, string[]> = {};
  for (const [key, values] of specGroups.value) {
    map[key] = values;
  }

  return map;
});

const previewMemberPrice = computed(() => previewSku.value?.memberPrice ?? displayMemberPrice.value);

const previewStockText = computed(() => {
  const sku = previewSku.value;

  return sku ? `库存 ${sku.availableStock} 件` : '';
});

const previewDepositText = computed(() => {
  const sku = previewSku.value;
  if (!sku || sku.depositAmount == null) {
    return '';
  }

  return `定金 ${formatMoney(sku.depositAmount)} · 尾款 ${formatMoney(sku.finalAmount ?? 0)}`;
});

function findSkuBySpec(selected: Record<string, string>): MallSku | null {
  for (const sku of product.value?.skus ?? []) {
    const spec = parseSpecValues(sku);
    if (!spec) {
      continue;
    }

    if (Object.entries(selected).every(([key, value]) => !spec[key] || spec[key] === value)) {
      return sku;
    }
  }

  return null;
}

function selectSpec(key: string, value: string): void {
  const next = { ...specSelected.value, [key]: value };
  const matched = findSkuBySpec(next);
  if (matched) {
    const spec = parseSpecValues(matched) ?? {};
    for (const groupKey of specKeys.value) {
      if (spec[groupKey]) {
        next[groupKey] = spec[groupKey];
      }
    }

    specSelected.value = next;
    previewSku.value = matched;
    clampQty(matched);
  }
}

function pickSku(sku: MallSku): void {
  previewSku.value = sku;
  specSelected.value = parseSpecValues(sku) ?? {};
  clampQty(sku);
}

function clampQty(sku: MallSku): void {
  sheetQty.value = Math.min(Math.max(1, sheetQty.value), Math.max(1, sku.availableStock));
}

function changeQty(delta: number): void {
  const stock = previewSku.value?.availableStock ?? 0;
  sheetQty.value = Math.min(Math.max(1, sheetQty.value + delta), Math.max(1, stock));
}

function openSheet(target: 'cart' | 'buy'): void {
  if (!product.value) {
    return;
  }

  if (!requireLogin()) {
    return;
  }

  intent.value = target;
  previewSku.value = displaySku.value;
  specSelected.value = displaySku.value ? parseSpecValues(displaySku.value) ?? {} : {};
  sheetQty.value = 1;
  sheetVisible.value = true;
}

function closeSheet(): void {
  sheetVisible.value = false;
}

async function confirmSheet(): Promise<void> {
  const sku = previewSku.value;
  if (!sku || sku.availableStock <= 0 || submitting.value) {
    return;
  }

  submitting.value = true;
  try {
    if (intent.value === 'cart') {
      // quantity 是绝对覆盖。读车失败走 catch，不能按空车把已有数量写掉。
      const cart = await getCart();
      const current = cart.find((row) => row.skuId === sku.id)?.quantity ?? 0;
      const next = Math.min(current + sheetQty.value, Math.max(sku.availableStock, 0));
      if (next < 1) {
        showToast('暂时缺货');
        return;
      }
      await addToCart(sku.id, next);
      selectedSku.value = sku;
      showToast('已加入购物车');
    } else {
      navigateTo(
        `/pages/mall/confirm?mode=buy&productId=${productId.value}&skuId=${sku.id}&quantity=${sheetQty.value}`
      );
    }

    sheetVisible.value = false;
  } catch (error) {
    toastError(error, intent.value === 'cart' ? '加入购物车失败' : '下单准备失败');
    // 服务端可能因库存变化拒绝请求，拉一次详情让页面回到真实状态。
    void loadProduct();
  } finally {
    submitting.value = false;
  }
}

async function onFavorite(): Promise<void> {
  if (!product.value || !requireLogin()) {
    return;
  }

  try {
    const result = await toggleFavorite(product.value.id);
    product.value.favorited = result.active;
    showToast(result.active ? '已收藏' : '已取消收藏');
  } catch (error) {
    toastError(error, '操作失败');
  }
}

async function loadProduct(): Promise<void> {
  state.value = 'loading';
  try {
    const detail = await getProduct(productId.value);
    product.value = detail;
    selectedSku.value = detail.skus[0] ?? null;
    state.value = 'ready';
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }

    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = product.value ? 'ready' : 'error';
  }
}

onLoad((query) => {
  productId.value = query?.id ?? '';

  if (!productId.value) {
    state.value = 'empty';
    return;
  }

  void loadProduct();
});

/** 下单 / 加购返回后刷新库存与收藏态，首屏由 onLoad 负责。 */
onShow(() => {
  if (firstShown) {
    firstShown = false;
    return;
  }

  if (productId.value && product.value) {
    void loadProduct();
  }
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.cover {
  width: 100%;
  height: 750rpx;
  background: $hui-bg-color-subtle;

  &--empty {
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

.summary {
  padding: $hui-spacing-md $hui-gap-page-x;
  background: $hui-bg-color;

  &__price {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
  }

  &__now {
    font-size: 48rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-color-primary-text;
  }

  &__origin {
    margin-left: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    text-decoration: line-through;
    color: $hui-text-color-placeholder;
  }

  &__discount,
  &__sale {
    margin-left: $hui-spacing-sm;
  }

  &__name {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__subtitle {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__meta-item {
    margin-right: $hui-spacing-md;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.sku-line {
  display: flex;
  align-items: center;
  min-height: $hui-tap-height;
  margin-top: $hui-spacing-base;
  padding: 0 $hui-spacing-sm;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-base;

  &__label {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    min-width: 0;
    margin: 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__arrow {
    flex-shrink: 0;
  }
}

.preorder {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-base;
  background: $hui-color-warning-light;
  border-radius: $hui-radius-base;

  &__row {
    display: flex;
    align-items: center;
    min-height: 48rpx;
  }

  &__label {
    width: 144rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
  }
}

.detail {
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md $hui-gap-page-x;
  background: $hui-bg-color;

  &__title {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__content {
    margin-top: $hui-spacing-base;
  }

  &__p {
    display: block;
    margin-bottom: $hui-spacing-base;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-loose;
    color: $hui-text-color;
  }

  &__empty {
    display: block;
    padding: $hui-spacing-md 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }
}

.footer-space {
  height: 200rpx;
}

.action-bar {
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

  &__icon {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: $hui-tap-height;
    min-height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    border-radius: $hui-radius-base;
  }

  &__icon-text {
    margin-top: 2rpx;
    font-size: 20rpx;
    color: $hui-text-color-secondary;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
    background: $hui-color-primary-light;
    border-radius: $hui-radius-pill;
  }

  &__main {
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
  max-height: 80vh;
  overflow-y: auto;
  padding: $hui-spacing-md $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-md} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  border-radius: $hui-radius-xl $hui-radius-xl 0 0;
  box-shadow: $hui-shadow-pop;

  &__head {
    display: flex;
    align-items: center;
  }

  &__title {
    flex: 1;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin: -#{$hui-spacing-sm};
  }

  &__preview {
    display: flex;
    align-items: flex-end;
    margin-top: $hui-spacing-sm;
  }

  &__img {
    width: 160rpx;
    height: 160rpx;
    margin-right: $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-base;
  }

  &__pricebox {
    flex: 1;
    min-width: 0;
  }

  &__price {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__stock,
  &__deposit {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__confirm {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-top: $hui-spacing-md;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--busy {
      background: $hui-text-color-disabled;
    }
  }
}

.spec {
  margin-top: $hui-spacing-md;

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__values {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
    gap: $hui-spacing-sm;
  }

  &__value {
    min-width: 120rpx;
    min-height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    line-height: $hui-tap-height;
    text-align: center;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border: 2rpx solid $hui-border-color;
    border-radius: $hui-radius-base;

    &.is-on {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
      border-color: $hui-color-primary;
    }
  }
}

.qty {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-md;

  &__label {
    flex: 1;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__stepper {
    display: flex;
    align-items: center;
  }

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 72rpx;
    height: 72rpx;
    font-size: $hui-font-size-lg;
    color: $hui-text-color;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-sm;

    &.is-off {
      color: $hui-text-color-disabled;
    }
  }

  &__num {
    min-width: 96rpx;
    font-size: $hui-font-size-base;
    text-align: center;
  }
}
</style>
