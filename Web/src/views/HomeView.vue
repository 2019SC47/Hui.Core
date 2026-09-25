<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import CategoryNav from '@/components/CategoryNav.vue';
import HeroBanner from '@/components/HeroBanner.vue';
import VideoGrid from '@/components/VideoGrid.vue';
import { categories, videos } from '@/mock/portal';

const route = useRoute();

function readKeyword(): string {
  return typeof route.query.kw === 'string' ? route.query.kw : '';
}

function readCategory(): string {
  return route.query.cat === 'hot' ? 'hot' : 'rec';
}

const activeCategory = ref(readCategory());
const keyword = ref(readKeyword());
const visibleCount = ref(24);

watch(
  () => [route.query.kw, route.query.cat],
  () => {
    keyword.value = readKeyword();
    activeCategory.value = readCategory();
  },
);

watch([activeCategory, keyword], () => {
  visibleCount.value = 24;
});

const filtered = computed(() => {
  if (keyword.value) {
    return videos.filter((video) => video.title.includes(keyword.value));
  }
  if (activeCategory.value === 'hot') {
    return [...videos].sort((a, b) => b.playCount - a.playCount);
  }
  if (activeCategory.value === 'rec') {
    return videos;
  }
  return videos.filter((video) => video.categoryId === activeCategory.value);
});

const visibleVideos = computed(() => filtered.value.slice(0, visibleCount.value));
const hasMore = computed(() => filtered.value.length > visibleCount.value);
</script>

<template>
  <div class="home">
    <HeroBanner />
    <div class="page-content">
      <CategoryNav v-model="activeCategory" :categories="categories" />
      <p v-if="keyword" class="search-hint">
        搜索“{{ keyword }}”找到 {{ filtered.length }} 条结果
      </p>
      <VideoGrid :videos="visibleVideos" />
      <div v-if="hasMore" class="load-more">
        <button type="button" class="load-btn" @click="visibleCount += 12">加载更多</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
}

.page-content {
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 16px 24px 40px;
}

.search-hint {
  margin: 0;
  font-size: 14px;
  color: var(--el-text-color-secondary);
}

.load-more {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}

.load-btn {
  padding: 9px 44px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  background: var(--bg-card);
  font-size: 14px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  transition: all 0.2s ease;
}

.load-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}
</style>
