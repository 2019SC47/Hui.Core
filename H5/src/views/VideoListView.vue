<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import * as videoApi from '@/api/modules/video';
import StateBlock from '@/components/StateBlock.vue';
import VideoCard from '@/components/VideoCard.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import type { VideoCategoryDto, VideoDto, VideoFavoriteDto, VideoSort } from '@/types/video';

type Scope = 'all' | 'mine' | 'favorites';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const requireLogin = useRequireLogin();

/** Core 的 mine / favorites 端点要登录，匿名访问列表只有「全部」 */
const scope = computed<Scope>(() => {
  const value = String(route.query.scope ?? '');
  return value === 'mine' || value === 'favorites' ? value : 'all';
});
const keyword = ref('');
/** 分类只作用于「全部」：Core 的 mine / favorites 端点不接受 categoryId */
const categories = ref<VideoCategoryDto[]>([]);
const categoryId = ref('');
/** 排序直接对应 Core 的 sort：缺省最新发布、popular 播放量、liked 点赞数；收藏走 Core 的收藏时间倒序 */
const sort = ref<VideoSort>('latest');

const sorts: { value: VideoSort; label: string }[] = [
  { value: 'latest', label: '最新' },
  { value: 'popular', label: '最热' },
  { value: 'liked', label: '点赞最多' },
];

onMounted(() => {
  void videoApi
    .getCategories()
    .then((list) => {
      categories.value = list;
    })
    .catch(() => undefined);
});

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<VideoDto>((pageIndex, pageSize) => {
    if (scope.value === 'mine') {
      return videoApi.getMine({ pageIndex, pageSize, keyword: keyword.value.trim() || undefined });
    }
    if (scope.value === 'favorites') {
      return videoApi.getFavorites(pageIndex, pageSize);
    }
    return videoApi.getVideos({
      pageIndex,
      pageSize,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value || undefined,
      sort: sort.value,
    });
  });

watch([scope, sort, categoryId], () => void reload());

const activeIndex = computed(() =>
  scope.value === 'mine' ? 1 : scope.value === 'favorites' ? 2 : 0,
);
const categoryName = computed(
  () => categories.value.find((item) => item.id === categoryId.value)?.name ?? '',
);
const listLabel = computed(() => {
  if (scope.value === 'mine') {
    return '我的视频';
  }
  if (scope.value === 'favorites') {
    return '我的收藏';
  }
  return categoryName.value || '全部视频';
});
const emptyText = computed(() => {
  if (scope.value === 'mine') {
    return '还没有投稿过视频';
  }
  return scope.value === 'favorites' ? '还没有收藏任何视频' : '还没有可用的视频';
});

function selectScope(index: number) {
  const next: Scope = index === 1 ? 'mine' : index === 2 ? 'favorites' : 'all';
  if (next === scope.value) {
    return;
  }
  if (next !== 'all' && !requireLogin()) {
    return;
  }
  categoryId.value = '';
  void router.replace({ name: 'video', query: next === 'all' ? {} : { scope: next } });
}

function selectCategory(id: string) {
  categoryId.value = categoryId.value === id ? '' : id;
}

function goPublish() {
  if (requireLogin()) {
    void router.push({ name: 'video-new' });
  }
}

/** 分页器只按 VideoDto 收口，收藏页签的行由 Core 多带 favoriteAt */
function collectedAt(video: VideoDto): string {
  return scope.value === 'favorites' ? (video as VideoFavoriteDto).favoriteAt : '';
}
</script>

<template>
  <div class="video-page">
    <van-nav-bar title="视频" left-arrow fixed placeholder @click-left="goBack">
      <template #right>
        <span class="nav-action" @click="goPublish">投稿</span>
      </template>
    </van-nav-bar>

    <div class="video-head card">
      <van-search
        v-model="keyword"
        class="video-search"
        shape="round"
        placeholder="搜索视频标题"
        @search="reload"
        @clear="reload"
      />
      <div v-if="scope === 'all' && categories.length" class="video-cats">
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="chip video-cat"
          :class="{ 'chip--accent': categoryId === cat.id }"
          @click="selectCategory(cat.id)"
        >
          {{ cat.name }}
        </button>
      </div>
      <van-tabs :active="activeIndex" shrink line-width="20" @update:active="selectScope">
        <van-tab title="全部" />
        <van-tab title="我的" />
        <van-tab title="收藏" />
      </van-tabs>
    </div>

    <div class="video-body">
      <div class="video-filter">
        <span>{{ listLabel }}</span>
        <span v-if="loaded" class="video-filter-count num">{{ totalCount }} 个</span>
      </div>
      <div v-if="scope === 'all'" class="video-tools">
        <button
          v-for="item in sorts"
          :key="item.value"
          type="button"
          class="chip video-tool"
          :class="{ 'chip--accent': sort === item.value }"
          @click="sort = item.value"
        >
          {{ item.label }}
        </button>
      </div>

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
            class="card-list video-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
          >
            <VideoCard
              v-for="video in items"
              :key="video.id"
              :video="video"
              :collected-at="collectedAt(video)"
            />
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.video-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.video-head {
  overflow: hidden;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-xs);
}

.video-search {
  margin: 0;
  padding: 0 var(--h5-gap-md);
}

.video-head :deep(.van-tabs__wrap) {
  padding: 0 var(--h5-gap-sm);
}

/* 分类横滚胶囊：只在「全部」作用域出现，再点一次取消筛选 */
.video-cats {
  display: flex;
  gap: var(--h5-gap-sm);
  overflow-x: auto;
  padding: 0 var(--h5-gap-md) var(--h5-gap-sm);
}

.video-cat {
  flex: none;
}

.video-head :deep(.van-tabs__nav) {
  padding: 0;
}

.video-body {
  margin-top: var(--h5-gap-md);
}

.video-filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 var(--h5-gap-xs) var(--h5-gap-sm);
  font-size: 15px;
}

.video-filter-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

/* 排序胶囊：Core 只认三种取值，切换即重新拉第一页 */
.video-tools {
  display: flex;
  gap: var(--h5-gap-sm);
  margin-bottom: var(--h5-gap-md);
}

.video-tool {
  min-height: 32px;
  padding: 3px 12px;
  border: 0;
  font-size: 12px;
  line-height: 18px;
}

.video-tool:active {
  opacity: 0.7;
}

.video-list {
  gap: var(--h5-gap-md);
}
</style>
