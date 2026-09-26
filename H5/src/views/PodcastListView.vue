<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as podcastApi from '@/api/modules/podcast';
import PodcastCard from '@/components/PodcastCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import type { PodcastCategoryDto, PodcastDto } from '@/types/podcast';

type Scope = 'all' | 'subscriptions';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const requireLogin = useRequireLogin();
const auth = useAuthStore();

/** 「我的订阅」要登录，匿名访问一律回落到全部 */
const scope = computed<Scope>(() =>
  String(route.query.scope ?? '') === 'subscriptions' && auth.isLogin ? 'subscriptions' : 'all',
);
const keyword = ref('');
const categories = ref<PodcastCategoryDto[]>([]);
const categoryId = ref('');

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<PodcastDto>((pageIndex, pageSize) => {
    if (scope.value === 'subscriptions') {
      return podcastApi.getSubscriptions(pageIndex, pageSize);
    }
    return podcastApi.getPodcasts({
      pageIndex,
      pageSize,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value || undefined,
    });
  });

watch([scope, categoryId], () => void reload());

onMounted(() => {
  void podcastApi
    .getCategories()
    .then((list) => {
      categories.value = list;
    })
    .catch(() => undefined);
});

const listLabel = computed(() => {
  if (scope.value === 'subscriptions') {
    return '我的订阅';
  }
  return categoryName.value || '全部播客';
});
const categoryName = computed(
  () => categories.value.find((item) => item.id === categoryId.value)?.name ?? '',
);
const emptyText = computed(() =>
  scope.value === 'subscriptions' ? '还没有订阅任何播客' : '还没有上架的播客',
);

function selectScope(index: number) {
  const next: Scope = index === 1 ? 'subscriptions' : 'all';
  if (next === scope.value) {
    return;
  }
  if (next !== 'all' && !requireLogin()) {
    return;
  }
  categoryId.value = '';
  void router.replace({ name: 'podcast', query: next === 'all' ? {} : { scope: next } });
}

function selectCategory(id: string) {
  categoryId.value = categoryId.value === id ? '' : id;
}
</script>

<template>
  <div class="pod-page">
    <van-nav-bar title="播客" left-arrow fixed placeholder @click-left="goBack" />

    <div class="pod-head card">
      <van-search
        v-model="keyword"
        class="pod-search"
        shape="round"
        placeholder="搜索专辑标题或简介"
        @search="reload"
        @clear="reload"
      />
      <div v-if="scope === 'all' && categories.length" class="pod-cats">
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="chip pod-cat"
          :class="{ 'chip--accent': categoryId === cat.id }"
          @click="selectCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>
      <van-tabs :active="scope === 'subscriptions' ? 1 : 0" shrink line-width="20" @update:active="selectScope">
        <van-tab title="全部" />
        <van-tab title="我的订阅" />
      </van-tabs>
    </div>

    <div class="pod-body">
      <div class="pod-filter">
        <span>{{ listLabel }}</span>
        <span v-if="loaded" class="pod-filter-count num">{{ totalCount }} 张专辑</span>
      </div>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          :empty-text="emptyText"
          @retry="reload"
        >
          <div class="pod-list card">
            <van-list
              v-model:loading="loading"
              v-model:error="error"
              :immediate-check="false"
              :finished="finished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="load"
            >
              <PodcastCard v-for="podcast in items" :key="podcast.id" :podcast="podcast" />
            </van-list>
          </div>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.pod-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.pod-head {
  overflow: hidden;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-xs);
}

.pod-search {
  margin: 0;
  padding: 0 var(--h5-gap-md);
}

.pod-head :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
}

.pod-head :deep(.van-tabs__nav) {
  padding: 0;
}

/* 分类横滚胶囊：与博客标签、视频分类同一形态 */
.pod-cats {
  display: flex;
  gap: var(--h5-gap-sm);
  overflow-x: auto;
  padding: 0 var(--h5-gap-md) var(--h5-gap-sm);
}

.pod-cat {
  flex: none;
}

.pod-body {
  margin-top: var(--h5-gap-md);
}

.pod-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--h5-gap-xs) var(--h5-gap-sm);
  font-size: 15px;
}

.pod-filter-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.pod-list {
  overflow: hidden;
}
</style>
