<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as mallApi from '@/api/modules/mall';
import MallPrice from '@/components/MallPrice.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { MallAfterSaleDto, MallAfterSaleStatus } from '@/types/shop';
import { formatDateTime } from '@/utils/format';
import {
  afterSaleItemSummary,
  afterSaleOrderStatusText,
  afterSaleStatusClass,
  afterSaleStatusText,
  afterSaleTypeText,
} from '@/utils/mallAfterSale';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

/** 页签索引 → Core 售后状态单值；undefined 表示「全部」，不筛选时整个 status 参数省略 */
const tabStatus: (MallAfterSaleStatus | undefined)[] = [undefined, 0, 1, 2, 3, 4];
const tabs = ['全部', '待处理', '已通过', '已拒绝', '已退款', '已取消'];

const fromQuery = tabStatus.findIndex(
  (value) => value !== undefined && String(value) === String(route.query.status ?? ''),
);
const active = ref(fromQuery + 1 > 0 ? fromQuery + 1 : 0);

const status = computed<MallAfterSaleStatus | undefined>(() => tabStatus[active.value]);

const { items, loading, refreshing, finished, error, loaded, load, reload, refresh } =
  usePagedList<MallAfterSaleDto>((pageIndex, pageSize) =>
    mallApi.getAfterSales({ pageIndex, pageSize, status: status.value }),
  );

watch(active, () => void reload());
// van-list 关了 immediate-check，首屏必须由页面自己拉一次，否则进页面只会停在「加载中」
onMounted(() => void reload());

const emptyText = computed(() =>
  status.value === undefined ? '还没有售后申请记录' : '当前状态下没有售后记录',
);

function goDetail(id: string) {
  void router.push({ name: 'mall-after-sale-detail', params: { id } });
}

function goOrder(id: string) {
  void router.push({ name: 'mall-order-detail', params: { id } });
}
</script>

<template>
  <div class="as-page">
    <van-nav-bar title="售后记录" left-arrow fixed placeholder @click-left="goBack" />

    <van-tabs v-model:active="active" shrink line-width="20" class="as-tabs">
      <van-tab v-for="label in tabs" :key="label" :title="label" />
    </van-tabs>

    <div class="as-body">
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          :empty-text="emptyText"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="as-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <div v-for="item in items" :key="item.id" class="card as-item" @click="goDetail(item.id)">
              <div class="as-head">
                <span class="as-no num">{{ item.afterSaleNo }}</span>
                <span class="badge" :class="afterSaleStatusClass(item.status)">
                  {{ afterSaleStatusText(item.status) }}
                </span>
              </div>
              <div v-if="item.firstItemName" class="as-goods">
                <van-image v-if="item.firstItemCover" class="as-thumb" :src="item.firstItemCover" fit="cover" />
                <span v-else class="as-thumb as-thumb--empty"><i class="iconfont icon-shangcheng" /></span>
                <p class="as-goods-name">{{ item.firstItemName }}</p>
                <span v-if="afterSaleItemSummary(item)" class="as-goods-count num">
                  {{ afterSaleItemSummary(item) }}
                </span>
              </div>
              <div class="as-main">
                <div class="as-amount">
                  <span class="as-amount-label">退款金额</span>
                  <MallPrice :value="item.refundAmount" />
                </div>
                <span class="as-type">
                  {{ afterSaleTypeText(item.type) }}
                  <em v-if="afterSaleOrderStatusText(item.orderStatus)" class="as-order-flag">
                    订单{{ afterSaleOrderStatusText(item.orderStatus) }}
                  </em>
                </span>
              </div>
              <p class="as-reason">{{ item.reason }}</p>
              <div class="as-foot">
                <button type="button" class="as-order" @click.stop="goOrder(item.orderId)">
                  订单 {{ item.orderNo }}
                  <van-icon name="arrow" />
                </button>
                <span class="as-time num">{{ formatDateTime(item.createdAt) }}</span>
              </div>
            </div>
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.as-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.as-tabs {
  background: var(--h5-card);
}

.as-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.as-list {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
}

.as-item {
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.as-item:active {
  background: var(--h5-fill);
}

.as-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--h5-gap-sm);
  border-bottom: 1px solid var(--h5-hairline);
}

.as-no {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.as-goods {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  padding-top: var(--h5-gap-md);
}

.as-thumb {
  flex: none;
  width: 44px;
  height: 44px;
  overflow: hidden;
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
}

.as-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 18px;
}

.as-goods-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  margin: 0;
  color: var(--h5-text);
  font-size: 13px;
  line-height: 19px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.as-goods-count {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.as-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-sm) 0 0;
}

.as-amount {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-xs);
}

.as-amount-label {
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.as-type {
  display: inline-flex;
  align-items: baseline;
  gap: var(--h5-gap-xs);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.as-order-flag {
  font-style: normal;
}

.as-reason {
  display: -webkit-box;
  overflow: hidden;
  margin: var(--h5-gap-xs) 0 0;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text);
  font-size: 13px;
  line-height: 19px;
}

.as-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--h5-gap-sm);
  padding-top: var(--h5-gap-sm);
  border-top: 1px solid var(--h5-hairline);
}

.as-order {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.as-order:active {
  color: var(--h5-primary);
}

.as-time {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}
</style>
