<script setup lang="ts">
import { onMounted } from 'vue';

import * as mallApi from '@/api/modules/mall';
import MallProductCard from '@/components/MallProductCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { MallProductDto } from '@/types/shop';

const goBack = useNavBack();

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<MallProductDto>((pageIndex, pageSize) => mallApi.getFavorites(pageIndex, pageSize));

onMounted(reload);
</script>

<template>
  <div class="fv-page">
    <van-nav-bar title="我的收藏" left-arrow fixed placeholder @click-left="goBack" />

    <div class="fv-body">
      <div class="fv-filter">
        <span>收藏的商品</span>
        <span v-if="loaded" class="fv-count num">{{ totalCount }} 件</span>
      </div>
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="还没有收藏任何商品"
          @retry="reload"
        >
          <div class="fv-grid">
            <van-list
              v-model:loading="loading"
              v-model:error="error"
              :immediate-check="false"
              :finished="finished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="load"
            >
              <div class="fv-grid-inner">
                <MallProductCard v-for="item in items" :key="item.id" :product="item" />
              </div>
            </van-list>
          </div>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.fv-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.fv-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--h5-gap-xs) var(--h5-gap-sm);
  font-size: 15px;
  font-weight: 600;
}

.fv-count {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.fv-grid-inner {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--h5-gap-md);
}
</style>
