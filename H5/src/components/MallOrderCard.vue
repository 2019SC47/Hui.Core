<script setup lang="ts">
import { computed } from 'vue';

import MallPrice from '@/components/MallPrice.vue';
import { useCountdown } from '@/composables/useCountdown';
import type { MallOrderDto } from '@/types/shop';
import { orderPayClosedTip, orderPayDeadline, orderStatusClass, orderStatusText } from '@/utils/mall';
import { afterSaleStatusClass, afterSaleStatusText } from '@/utils/mallAfterSale';
import { formatDateTime } from '@/utils/format';

const props = defineProps<{ order: MallOrderDto }>();
const emit = defineEmits<{ expired: [] }>();

const payable = computed(() => props.order.orderStatus === 0 || props.order.orderStatus === 1);

/** 待付款与待付尾款都按 expireAt 倒计时；尾款阶段的 expireAt 即 Core 写入的尾款截止时间 */
const { remaining, expired } = useCountdown(() => orderPayDeadline(props.order), () => emit('expired'));

/** 归零后只说明订单正在等待系统关闭，状态仍等列表重拉后由服务端返回 */
const closedTip = computed(() => (expired.value ? orderPayClosedTip(props.order.orderStatus) : ''));

const payLabel = computed(() => {
  if (props.order.orderStatus === 1) {
    return '待付尾款';
  }
  if (props.order.orderStatus === 0 && props.order.preorderStatus === 1) {
    return '应付定金';
  }
  if (props.order.orderStatus === 0) {
    return '应付';
  }
  return props.order.paidAmount > 0 ? '实付' : '合计';
});

const payAmount = computed(() =>
  payable.value ? props.order.payableAmount : props.order.paidAmount || props.order.totalAmount,
);

const coverCount = computed(() => Math.min(props.order.items.length, 3));
const moreCount = computed(() => Math.max(0, props.order.items.length - coverCount.value));

/** Core 在订单行内联最新一条售后的状态；无售后为 null，文案与售后详情页同一套口径 */
const afterSaleBadge = computed(() =>
  props.order.afterSaleStatus === null
    ? null
    : {
        text: `售后 ${afterSaleStatusText(props.order.afterSaleStatus)}`,
        className: afterSaleStatusClass(props.order.afterSaleStatus),
      },
);
</script>

<template>
  <router-link class="ocard" :to="{ name: 'mall-order-detail', params: { id: order.id } }">
    <div class="ocard-head">
      <span class="ocard-no num">{{ order.orderNo }}</span>
      <span class="ocard-states">
        <span v-if="afterSaleBadge" class="badge" :class="afterSaleBadge.className">{{ afterSaleBadge.text }}</span>
        <span class="badge" :class="orderStatusClass(order.orderStatus)">{{ orderStatusText(order.orderStatus) }}</span>
      </span>
    </div>

    <div class="ocard-items">
      <div v-for="item in order.items.slice(0, 3)" :key="item.skuId" class="ocard-item">
        <van-image v-if="item.cover" class="ocard-thumb" :src="item.cover" fit="cover" />
        <span v-else class="ocard-thumb ocard-thumb--empty"><i class="iconfont icon-shangcheng" /></span>
        <div class="ocard-item-main">
          <p class="ocard-item-name">{{ item.productName }}</p>
          <p v-if="item.skuName" class="ocard-item-sku">{{ item.skuName }}</p>
        </div>
        <span class="ocard-item-qty num">×{{ item.quantity }}</span>
      </div>
      <p v-if="moreCount" class="ocard-more num">等 {{ order.items.length }} 件商品</p>
    </div>

    <div class="ocard-foot">
      <div class="ocard-amount">
        <span class="ocard-amount-label">{{ payLabel }}</span>
        <MallPrice :value="payAmount" />
      </div>
      <span v-if="remaining" class="ocard-count num">剩 {{ remaining }}</span>
      <span v-else-if="closedTip" class="ocard-count ocard-count--warn num">{{ closedTip }}</span>
      <span v-else-if="order.orderStatus === 0" class="ocard-count num">{{ formatDateTime(order.createdAt) }} 下单</span>
    </div>
  </router-link>
</template>

<style scoped>
.ocard {
  display: block;
  padding: var(--h5-gap-md);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: inherit;
  text-decoration: none;
}

.ocard:active {
  background: var(--h5-fill);
}

.ocard-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--h5-gap-sm);
  border-bottom: 1px solid var(--h5-hairline);
}

.ocard-no {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.ocard-states {
  display: inline-flex;
  align-items: center;
  gap: var(--h5-gap-xs);
}

.ocard-items {
  padding: var(--h5-gap-sm) 0;
}

.ocard-item {
  display: grid;
  grid-template-columns: 44px 1fr auto;
  gap: var(--h5-gap-sm);
  align-items: center;
  padding: var(--h5-gap-xs) 0;
}

.ocard-thumb {
  width: 44px;
  height: 44px;
  overflow: hidden;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.ocard-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.ocard-item-main {
  min-width: 0;
}

.ocard-item-name {
  display: -webkit-box;
  overflow: hidden;
  margin: 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
  font-size: 13px;
  line-height: 19px;
}

.ocard-item-sku {
  margin: 1px 0 0;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ocard-item-qty {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.ocard-more {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.ocard-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.ocard-amount {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-xs);
}

.ocard-amount-label {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.ocard-count {
  color: var(--h5-primary);
  font-size: 12px;
}

.ocard-count--warn {
  color: var(--h5-warning);
}
</style>
