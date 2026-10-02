<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import * as mallApi from '@/api/modules/mall';
import MallOrderCard from '@/components/MallOrderCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { MallOrderDto } from '@/types/shop';

const route = useRoute();
const goBack = useNavBack();

/** 页签索引 → Core orderStatus 单值；undefined 表示「全部」，不筛选时省略 status 参数 */
const tabStatus: (number | undefined)[] = [undefined, 0, 1, 2, 3, 4];
const tabs = ['全部', '待付款', '待付尾款', '待发货', '待收货', '已完成'];

const fromQuery = tabStatus.findIndex(
  (value) => value !== undefined && String(value) === String(route.query.status ?? ''),
);
const active = ref(fromQuery + 1 > 0 ? fromQuery + 1 : 0);

const status = computed<number | undefined>(() => tabStatus[active.value]);

const { items, loading, refreshing, finished, error, loaded, load, reload, refresh } =
  usePagedList<MallOrderDto>((pageIndex, pageSize) =>
    mallApi.getOrders({ pageIndex, pageSize, status: status.value }),
  );

watch(active, () => void reload());
// van-list 关了 immediate-check，首屏必须由页面自己拉一次，否则进页面只会停在「加载中」
onMounted(() => void reload());

const emptyText = computed(() =>
  status.value === undefined ? '还没有下过订单' : '当前状态下没有订单',
);
</script>

<template>
  <div class="ol-page">
    <van-nav-bar title="我的订单" left-arrow fixed placeholder @click-left="goBack" />

    <van-tabs v-model:active="active" shrink line-width="20" class="ol-tabs">
      <van-tab v-for="label in tabs" :key="label" :title="label" />
    </van-tabs>

    <div class="ol-body">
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
            class="ol-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <MallOrderCard v-for="order in items" :key="order.id" :order="order" @expired="reload" />
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.ol-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.ol-tabs {
  background: var(--h5-card);
}

.ol-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.ol-list {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
}
</style>
