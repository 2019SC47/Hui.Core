<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="购物车还是空的"
      empty-hint="去商城挑几件周边吧"
      @retry="loadCart"
    >
      <view class="rows">
        <view v-for="item in items" :key="item.skuId" class="row">
          <view
            class="check"
            :class="{ 'is-on': checked.includes(item.skuId) }"
            hover-class="hui-press"
            @tap="toggleCheck(item.skuId)"
          >
            <text v-if="checked.includes(item.skuId)" class="hui-glyph is-xs check__mark icon-cc-yes" />
          </view>

          <image
            v-if="item.cover"
            class="row__cover"
            :src="toFileUrl(item.cover)"
            mode="aspectFill"
            @tap="openProduct(item.productId)"
          />
          <view v-else class="row__cover row__cover--empty" @tap="openProduct(item.productId)">
            <view class="hui-icon is-md hui-icon--image" />
          </view>

          <view class="row__main">
            <text class="row__name hui-clamp-2" @tap="openProduct(item.productId)">{{ item.productName }}</text>
            <view class="row__tags">
              <text class="row__sku hui-chip">{{ item.skuName }}</text>
              <text v-if="item.saleType === SALE_TYPE.preorder" class="hui-chip is-warn">预售</text>
            </view>
            <view class="row__bottom">
              <view class="row__price">
                <text class="row__member">{{ formatMoney(item.memberPrice) }}</text>
                <text v-if="item.price > item.memberPrice" class="row__origin">{{ formatMoney(item.price) }}</text>
              </view>
              <view class="stepper">
                <view
                  class="stepper__btn"
                  :class="{ 'is-off': item.quantity <= 1 || quantityActing.includes(item.skuId) }"
                  hover-class="hui-press"
                  @tap="changeQuantity(item, -1)"
                >
                  -
                </view>
                <text class="stepper__num">{{ item.quantity }}</text>
                <view
                  class="stepper__btn"
                  :class="{
                    'is-off': item.quantity >= item.availableStock || quantityActing.includes(item.skuId),
                  }"
                  hover-class="hui-press"
                  @tap="changeQuantity(item, 1)"
                >
                  +
                </view>
              </view>
              <view class="row__del" hover-class="hui-press" @tap="removeItem(item)">
                <view class="hui-icon is-sm hui-icon--trash" />
              </view>
            </view>
            <text v-if="item.saleType === SALE_TYPE.preorder && item.depositAmount != null" class="row__deposit">
              单件定金 {{ formatMoney(item.depositAmount) }}
            </text>
          </view>
        </view>
      </view>

      <view class="footer-space" />

      <view class="bar">
        <view class="check" :class="{ 'is-on': allChecked }" hover-class="hui-press" @tap="toggleAll">
          <text v-if="allChecked" class="hui-glyph is-xs check__mark icon-cc-yes" />
        </view>
        <text class="bar__label">全选</text>
        <text class="bar__total">{{ totalText }}</text>
        <template v-if="mixedSelected">
          <view class="bar__action bar__action--ghost" hover-class="hui-press" @tap="checkout(SALE_TYPE.normal)">
            结算普通({{ normalCount }})
          </view>
          <view class="bar__action" hover-class="hui-press-dark" @tap="checkout(SALE_TYPE.preorder)">
            结算预售({{ preorderCount }})
          </view>
        </template>
        <view v-else class="bar__action" :class="{ 'is-off': !checkedCount }" hover-class="hui-press-dark" @tap="checkoutSelected">
          结算{{ checkedCount ? `(${checkedCount})` : '' }}
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import {
  addToCart,
  getCart,
  removeCartItem,
  SALE_TYPE,
  type MallCartItem,
} from '@/api/mall';
import { toFileUrl } from '@/utils/format';
import { formatMoney } from '@/utils/mall';
import { navigateTo } from '@/utils/navigate';
import { hideLoading, showConfirm, showLoading, toastError, showToast } from '@/utils/ui';
import type { ListState } from '@/composables/use-paged-list';

const items = ref<MallCartItem[]>([]);
const checked = ref<string[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
/** 数量写与删除各自按 skuId 占锁：同一行请求未回来前连点直接忽略。 */
const quantityActing = ref<string[]>([]);
const removingSku = ref('');
/** 加载票号：onShow / 下拉 / 写后静默刷新可能重叠，只让最后一次响应落地。 */
let loadTicket = 0;

const checkedItems = computed(() => items.value.filter((item) => checked.value.includes(item.skuId)));
const checkedCount = computed(() => checkedItems.value.length);
const allChecked = computed(() => items.value.length > 0 && checkedCount.value === items.value.length);

const normalItems = computed(() => checkedItems.value.filter((item) => item.saleType === SALE_TYPE.normal));
const preorderItems = computed(() => checkedItems.value.filter((item) => item.saleType === SALE_TYPE.preorder));
const normalCount = computed(() => normalItems.value.length);
const preorderCount = computed(() => preorderItems.value.length);
const mixedSelected = computed(() => normalCount.value > 0 && preorderCount.value > 0);

/** 合计只是把服务端下发的单件价求和：普通按会员价，预售按定金，不做任何折扣推算。 */
const totalText = computed(() => {
  if (!checkedCount.value) {
    return '未选择商品';
  }

  const normal = normalItems.value.reduce((sum, item) => sum + item.memberPrice * item.quantity, 0);
  const deposit = preorderItems.value.reduce((sum, item) => sum + (item.depositAmount ?? 0) * item.quantity, 0);

  if (mixedSelected.value) {
    return `普通 ${formatMoney(normal)} · 定金 ${formatMoney(deposit)}`;
  }

  return preorderCount.value ? `定金合计 ${formatMoney(deposit)}` : `合计 ${formatMoney(normal)}`;
});

/** silent 用于写操作后的刷新：保留当前列表，不把整页切回加载态。 */
async function loadCart(silent = false): Promise<void> {
  const ticket = ++loadTicket;
  if (!silent) {
    state.value = 'loading';
  }

  try {
    const rows = await getCart();
    if (ticket !== loadTicket) {
      return;
    }

    items.value = rows;
    // 每次全量刷新后重置勾选，避免上一次结算过的 skuId 残留。
    checked.value = rows.map((item) => item.skuId);
    state.value = rows.length ? 'ready' : 'empty';
  } catch (error) {
    if (ticket !== loadTicket) {
      return;
    }

    if (!silent || !items.value.length) {
      errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
      state.value = 'error';
    }
  }
}

function toggleCheck(skuId: string): void {
  checked.value = checked.value.includes(skuId)
    ? checked.value.filter((id) => id !== skuId)
    : [...checked.value, skuId];
}

function toggleAll(): void {
  checked.value = allChecked.value ? [] : items.value.map((item) => item.skuId);
}

/** POST cart 是覆盖写绝对数量，成功后直接改本地行。 */
async function changeQuantity(item: MallCartItem, delta: number): Promise<void> {
  if (quantityActing.value.includes(item.skuId)) {
    return;
  }

  const next = item.quantity + delta;
  if (next < 1 || next > item.availableStock) {
    return;
  }

  quantityActing.value = [...quantityActing.value, item.skuId];
  try {
    await addToCart(item.skuId, next);
    // 请求期间列表可能已被静默刷新，行对象不一定还是原来那条，按 skuId 落值。
    const row = items.value.find((entry) => entry.skuId === item.skuId);
    if (row) {
      row.quantity = next;
    }
  } catch (error) {
    toastError(error, '修改数量失败');
    void loadCart(true);
  } finally {
    quantityActing.value = quantityActing.value.filter((id) => id !== item.skuId);
  }
}

async function removeItem(item: MallCartItem): Promise<void> {
  if (removingSku.value) {
    return;
  }

  // 锁在确认框之前：连点不会叠出两个确认框，取消后也能正常释放。
  removingSku.value = item.skuId;
  try {
    const confirmed = await showConfirm(`从购物车移除「${item.productName}」？`);
    if (!confirmed) {
      return;
    }

    showLoading('移除中');
    try {
      await removeCartItem(item.skuId);
      items.value = items.value.filter((row) => row.skuId !== item.skuId);
      checked.value = checked.value.filter((id) => id !== item.skuId);
      if (!items.value.length) {
        void loadCart(true);
      }
    } catch (error) {
      toastError(error, '移除失败');
    } finally {
      hideLoading();
    }
  } finally {
    removingSku.value = '';
  }
}

function checkout(saleType: number): void {
  const group = saleType === SALE_TYPE.preorder ? preorderItems.value : normalItems.value;
  if (!group.length) {
    showToast('没有可结算的商品');
    return;
  }

  const skuIds = group.map((item) => item.skuId).join(',');
  navigateTo(`/pages/mall/confirm?mode=cart&saleType=${saleType}&skuIds=${skuIds}`);
}

function checkoutSelected(): void {
  if (!checkedCount.value) {
    showToast('先勾选要结算的商品');
    return;
  }

  checkout(normalCount.value ? SALE_TYPE.normal : SALE_TYPE.preorder);
}

function openProduct(productId: string): void {
  navigateTo(`/pages/mall/product?id=${productId}`);
}

onShow(() => {
  void loadCart();
});

onPullDownRefresh(async () => {
  await loadCart();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  background: $hui-bg-color-page;
}

.rows {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.row {
  display: flex;
  align-items: flex-start;
  padding: $hui-spacing-base $hui-spacing-sm;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__cover {
    width: 160rpx;
    height: 160rpx;
    margin: 0 $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-base;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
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

  &__bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: auto;
    padding-top: $hui-spacing-sm;
  }

  &__price {
    display: flex;
    align-items: baseline;
    min-width: 0;
  }

  &__member {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__origin {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-decoration: line-through;
    color: $hui-text-color-placeholder;
  }

  &__del {
    display: flex;
    align-items: center;
    justify-content: center;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin-right: -#{$hui-spacing-xs};
    border-radius: $hui-radius-sm;
  }

  &__deposit {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-warning;
  }
}

.check {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 44rpx;
  height: 44rpx;
  /* 勾选框视觉尺寸小，点击区靠 padding 撑到 88rpx 以上 */
  padding: 22rpx;
  margin: -22rpx -8rpx -22rpx -22rpx;
  border: 3rpx solid $hui-border-color-strong;
  border-radius: 50%;

  &.is-on {
    background: $hui-color-primary;
    border-color: $hui-color-primary;
  }

  &__mark {
    color: $hui-text-color-inverse;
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

.footer-space {
  height: 220rpx;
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

  &__label {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__total {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    text-align: right;
    color: $hui-text-color;
  }

  &__action {
    flex-shrink: 0;
    height: 72rpx;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-md;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    line-height: 72rpx;
    color: $hui-text-color-inverse;
    background: $hui-color-primary;
    border-radius: $hui-radius-pill;

    &--ghost {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
    }

    &.is-off {
      color: $hui-text-color-inverse;
      background: $hui-text-color-disabled;
    }
  }
}
</style>
