<script setup lang="ts">
import { computed } from 'vue';

import MallPrice from '@/components/MallPrice.vue';
import type { MallCartItemDto } from '@/types/shop';
import { formatDiscount } from '@/utils/format';

const props = defineProps<{ item: MallCartItemDto; checked: boolean; busy?: boolean; removing?: boolean }>();
const emit = defineEmits<{
  toggle: [];
  quantity: [value: number];
  remove: [];
}>();

const isPresale = computed(() => props.item.saleType === 1);
const discountText = computed(() => formatDiscount(props.item.memberDiscountRate));
/** 展示口径：预售按定金、普通按会员价；真正结算以 Core 订单返回为准 */
const unitShown = computed(() =>
  isPresale.value ? (props.item.depositAmount ?? props.item.memberPrice) : props.item.memberPrice,
);
const lineTotal = computed(() => unitShown.value * props.item.quantity);
</script>

<template>
  <van-swipe-cell>
    <div class="crow">
      <van-checkbox
        :model-value="checked"
        :disabled="item.availableStock <= 0"
        checked-color="var(--h5-primary)"
        @click="emit('toggle')"
      />
      <van-image v-if="item.cover" class="crow-cover" :src="item.cover" fit="cover" />
      <span v-else class="crow-cover crow-cover--empty"><i class="iconfont icon-shangcheng" /></span>
      <div class="crow-main">
        <p class="crow-name">{{ item.productName }}</p>
        <div class="crow-spec">
          <span class="crow-sku">{{ item.skuName || '默认规格' }}</span>
          <span v-if="isPresale" class="badge badge--sale">预售</span>
          <span v-else-if="discountText" class="badge badge--member">会员{{ discountText }}</span>
        </div>
        <div class="crow-bottom">
          <div class="crow-price">
            <span v-if="isPresale" class="crow-deposit">定金</span>
            <MallPrice :value="unitShown" />
          </div>
          <van-stepper
            :model-value="item.quantity"
            min="1"
            :max="item.availableStock"
            :disabled="busy || item.availableStock <= 0"
            integer
            theme="round"
            button-size="24"
            @update:model-value="emit('quantity', Number($event))"
          />
        </div>
        <p class="crow-sub num">
          {{ isPresale ? `小计定金 ¥${lineTotal.toFixed(2)}，尾款另计` : `小计 ¥${lineTotal.toFixed(2)}` }}
        </p>
      </div>
    </div>
    <template #right>
      <van-button square type="danger" class="crow-del" :disabled="removing" @click="emit('remove')">删除</van-button>
    </template>
  </van-swipe-cell>
</template>

<style scoped>
.crow {
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  background: var(--h5-card);
}

.crow :deep(.van-checkbox) {
  margin-top: var(--h5-gap-sm);
}

.crow-cover {
  flex: none;
  width: 72px;
  height: 72px;
  overflow: hidden;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.crow-cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 24px;
}

.crow-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.crow-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 14px;
  line-height: 20px;
}

.crow-spec {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-xs);
}

.crow-sku {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.crow-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--h5-gap-xs);
}

.crow-price {
  display: flex;
  align-items: baseline;
  gap: 2px;
}

.crow-deposit {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.crow-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.crow-del {
  height: 100%;
}
</style>
