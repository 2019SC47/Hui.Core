<script setup lang="ts">
import { computed } from 'vue';

import type { MemberAssetFlowDto } from '@/types/member';
import { formatDateTime, formatMoney } from '@/utils/format';
import { flowBizText } from '@/utils/mall';

const props = defineProps<{ flow: MemberAssetFlowDto }>();

const isBalance = computed(() => props.flow.assetType === 'BALANCE');
const positive = computed(() => props.flow.changeAmount >= 0);

/** BALANCE 折算成元、POINTS 直接整数；正负号显式给到用户 */
const changeText = computed(() => {
  const abs = isBalance.value ? formatMoney(Math.abs(props.flow.changeAmount)) : String(Math.abs(props.flow.changeAmount));
  return `${positive.value ? '+' : '-'}${isBalance.value ? '¥' : ''}${abs}`;
});

const afterText = computed(() => {
  const after = isBalance.value ? `¥${formatMoney(props.flow.balanceAfter)}` : String(props.flow.balanceAfter);
  return `${isBalance.value ? '余额' : '积分'} ${after}`;
});

const title = computed(() => props.flow.remark || flowBizText(props.flow.bizType));
</script>

<template>
  <div class="frow">
    <span class="frow-icon" :class="{ 'frow-icon--points': !isBalance }">
      <van-icon :name="isBalance ? 'balance-list-o' : 'gold-coin-o'" />
    </span>
    <div class="frow-main">
      <p class="frow-title">{{ title }}</p>
      <p class="frow-sub num">
        {{ flowBizText(flow.bizType) }} · {{ formatDateTime(flow.createdAt) }}
      </p>
    </div>
    <div class="frow-aside">
      <p class="frow-change num" :class="positive ? 'frow-change--in' : 'frow-change--out'">{{ changeText }}</p>
      <p class="frow-after num">{{ afterText }}</p>
    </div>
  </div>
</template>

<style scoped>
.frow {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: var(--h5-gap-md);
  align-items: center;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-top: 1px solid var(--h5-hairline);
}

.frow-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-size: 18px;
}

.frow-icon--points {
  background: var(--h5-warning-soft);
  color: var(--h5-warning);
}

.frow-main {
  min-width: 0;
}

.frow-title {
  margin: 0;
  overflow: hidden;
  font-size: 14px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frow-sub {
  margin: 2px 0 0;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frow-aside {
  flex: none;
  text-align: right;
}

.frow-change {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.frow-change--in {
  color: var(--h5-success);
}

.frow-change--out {
  color: var(--h5-text);
}

.frow-after {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}
</style>
