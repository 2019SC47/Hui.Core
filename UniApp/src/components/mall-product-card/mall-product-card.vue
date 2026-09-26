<template>
  <view class="pcard" hover-class="hui-press" @tap="open">
    <image v-if="product.cover" class="pcard__cover" :src="toFileUrl(product.cover)" mode="aspectFill" />
    <view v-else class="pcard__cover pcard__cover--empty">
      <view class="hui-icon is-lg hui-icon--image" />
    </view>

    <view class="pcard__body">
      <text class="pcard__name hui-clamp-2">{{ product.name }}</text>
      <view class="pcard__chips">
        <text v-if="product.saleType === SALE_TYPE.preorder" class="pcard__chip hui-chip is-warn">预售</text>
        <text v-else-if="product.isNew" class="pcard__chip hui-chip is-accent is-pill">新品</text>
        <text v-if="discount" class="pcard__chip hui-chip is-accent is-pill">{{ discount }}</text>
      </view>
      <view class="pcard__price">
        <text v-if="product.saleType === SALE_TYPE.preorder && product.minDepositAmount != null" class="pcard__deposit">
          定金 {{ formatMoney(product.minDepositAmount) }}
        </text>
        <text v-else class="pcard__member">{{ formatMoney(product.minMemberPrice) }}</text>
        <text v-if="product.minPrice > product.minMemberPrice" class="pcard__origin">{{ formatMoney(product.minPrice) }}</text>
      </view>
      <text class="pcard__sold">已售 {{ product.soldCount }}</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { SALE_TYPE, type MallProduct } from '@/api/mall';
import { discountText, formatMoney } from '@/utils/mall';
import { toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';

const props = defineProps<{
  product: MallProduct;
}>();

/** 折扣文案直接用服务端下发的折扣率，不在客户端比较价格反推。 */
const discount = computed(() => discountText(props.product.memberDiscountRate));

function open(): void {
  navigateTo(`/pages/mall/product?id=${props.product.id}`);
}
</script>

<style lang="scss" scoped>
.pcard {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: $hui-bg-color;
  border-radius: $hui-radius-base;

  &__cover {
    width: 100%;
    height: 320rpx;
    background: $hui-bg-color-subtle;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__body {
    display: flex;
    flex-direction: column;
    padding: $hui-spacing-sm;
  }

  &__name {
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
    min-height: calc(#{$hui-font-size-sm} * #{$hui-line-height-tight} * 2);
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-xs;
  }

  &__chip {
    margin: 0 $hui-spacing-xs 0 0;
  }

  &__price {
    display: flex;
    align-items: baseline;
    margin-top: $hui-spacing-xs;
  }

  &__member {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__deposit {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-semibold;
    color: $hui-color-primary-text;
  }

  &__origin {
    margin-left: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    text-decoration: line-through;
    color: $hui-text-color-placeholder;
  }

  &__sold {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}
</style>
