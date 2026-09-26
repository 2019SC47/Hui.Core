<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import * as mallApi from '@/api/modules/mall';
import MallProductCard from '@/components/MallProductCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { MallCategoryDto, MallIpDto, MallProductDto } from '@/types/shop';

const route = useRoute();
const goBack = useNavBack();

const keyword = ref((route.query.keyword as string) ?? '');
const categoryId = ref((route.query.categoryId as string) ?? '');
const ipId = ref((route.query.ipId as string) ?? '');

const categories = ref<MallCategoryDto[]>([]);
const ips = ref<MallIpDto[]>([]);

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<MallProductDto>((pageIndex, pageSize) =>
    mallApi.getProducts({
      pageIndex,
      pageSize,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value || undefined,
      ipId: ipId.value || undefined,
    }),
  );

watch([categoryId, ipId], () => void reload());

onMounted(() => {
  void mallApi
    .getCategories()
    .then((list) => {
      categories.value = list;
    })
    .catch(() => undefined);
  void mallApi
    .getIps()
    .then((list) => {
      ips.value = list;
    })
    .catch(() => undefined);
  void reload();
});

const title = computed(() => {
  if (keyword.value.trim()) {
    return `“${keyword.value.trim()}”`;
  }
  const ip = ips.value.find((item) => item.id === ipId.value);
  if (ip) {
    return ip.name;
  }
  const category = categories.value.find((item) => item.id === categoryId.value);
  return category ? category.name : '全部商品';
});

function toggleCategory(id: string) {
  categoryId.value = categoryId.value === id ? '' : id;
}

function toggleIp(id: string) {
  ipId.value = ipId.value === id ? '' : id;
}
</script>

<template>
  <div class="pl-page">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="goBack" />

    <div class="pl-head card">
      <van-search
        v-model="keyword"
        class="pl-search"
        shape="round"
        placeholder="搜索商品名称、简介或 IP"
        @search="reload"
        @clear="reload"
      />
      <div v-if="categories.length" class="pl-chips">
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="chip pl-chip"
          :class="{ 'chip--accent': categoryId === cat.id }"
          @click="toggleCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>
      <div v-if="ips.length" class="pl-chips">
        <button
          v-for="ip in ips"
          :key="ip.id"
          type="button"
          class="chip pl-chip"
          :class="{ 'chip--accent': ipId === ip.id }"
          @click="toggleIp(ip.id)"
        >
          {{ ip.name }}
        </button>
      </div>
    </div>

    <div class="pl-body">
      <div class="pl-filter">
        <span>商品</span>
        <span v-if="loaded" class="pl-count num">{{ totalCount }} 件</span>
      </div>
      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="没有符合条件的商品"
          @retry="reload"
        >
          <div class="pl-grid">
            <van-list
              v-model:loading="loading"
              v-model:error="error"
              :immediate-check="false"
              :finished="finished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="load"
            >
              <div class="pl-grid-inner">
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
.pl-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.pl-head {
  overflow: hidden;
  padding-bottom: var(--h5-gap-sm);
}

.pl-search {
  padding: var(--h5-gap-sm) var(--h5-gap-md) 0;
}

.pl-chips {
  display: flex;
  gap: var(--h5-gap-sm);
  overflow-x: auto;
  padding: var(--h5-gap-sm) var(--h5-gap-md) 0;
}

.pl-chip {
  flex: none;
  min-height: 30px;
  padding: 4px 12px;
  border: 0;
  font-size: 13px;
  line-height: 18px;
}

.pl-chip:active {
  opacity: 0.7;
}

.pl-body {
  margin-top: var(--h5-gap-md);
}

.pl-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--h5-gap-xs) var(--h5-gap-sm);
  font-size: 15px;
  font-weight: 600;
}

.pl-count {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.pl-grid-inner {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--h5-gap-md);
}
</style>
