<script setup lang="ts">
import { computed } from 'vue';

import MallPrice from '@/components/MallPrice.vue';
import type { MallProductDto } from '@/types/shop';
import { formatCount, formatDiscount } from '@/utils/format';

const props = defineProps<{ product: MallProductDto }>();

/** 会员价与原价相等时不显示划线价 */
const hasOriginal = computed(() => props.product.minPrice > props.product.minMemberPrice);
const discountText = computed(() => formatDiscount(props.product.memberDiscountRate));
</script>

<template>
  <router-link class="pcard" :to="{ name: 'mall-product', params: { id: product.id } }">
    <div class="pcard-cover">
      <van-image v-if="product.cover" :src="product.cover" fit="cover" width="100%" height="100%" />
      <span v-else class="pcard-cover-empty"><i class="iconfont icon-shangcheng" /></span>
      <span v-if="product.saleType === 1" class="pcard-flag pcard-flag--sale">预售</span>
      <span v-else-if="product.isNew" class="pcard-flag pcard-flag--new">新品</span>
    </div>
    <div class="pcard-main">
      <p class="pcard-name">{{ product.name }}</p>
      <p v-if="product.subtitle" class="pcard-sub">{{ product.subtitle }}</p>
      <div class="pcard-price">
        <MallPrice :value="product.minMemberPrice" />
        <span v-if="hasOriginal" class="price__old num">¥{{ product.minPrice.toFixed(2) }}</span>
      </div>
      <div class="pcard-foot">
        <span v-if="discountText" class="badge badge--member">会员{{ discountText }}</span>
        <span v-else class="pcard-spacer" />
        <span class="pcard-sold num">{{ formatCount(product.soldCount) }} 人付款</span>
      </div>
    </div>
  </router-link>
</template>

<style scoped>
.pcard {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: inherit;
  text-decoration: none;
}

.pcard:active {
  background: var(--h5-fill);
}

.pcard-cover {
  position: relative;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background: var(--h5-fill);
}

.pcard-cover :deep(.van-image) {
  display: block;
  width: 100%;
  height: 100%;
}

.pcard-cover-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: var(--h5-text-tertiary);
  font-size: 28px;
}

.pcard-flag {
  position: absolute;
  top: var(--h5-gap-sm);
  left: var(--h5-gap-sm);
}

.pcard-flag--sale {
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.pcard-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  padding: var(--h5-gap-sm) var(--h5-gap-md) var(--h5-gap-md);
}

.pcard-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.pcard-sub {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}

.pcard-price {
  display: flex;
  align-items: baseline;
  margin-top: auto;
  padding-top: var(--h5-gap-xs);
}

.pcard-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--h5-gap-xs);
}

.pcard-spacer {
  flex: 1;
}

.pcard-sold {
  color: var(--h5-text-tertiary);
  font-size: 11px;
}
</style>
