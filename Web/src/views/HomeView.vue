<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import CategoryNav from '@/components/CategoryNav.vue';
import HeroCarousel from '@/components/HeroCarousel.vue';
import VideoGrid from '@/components/VideoGrid.vue';
import { banners, categories, videos } from '@/mock/portal';

const route = useRoute();

const activeCategory = ref('rec');
const keyword = ref(typeof route.query.kw === 'string' ? route.query.kw : '');
const visibleCount = ref(24);

watch(
  () => route.query.kw,
  (kw) => {
    keyword.value = typeof kw === 'string' ? kw : '';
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
    <HeroCarousel v-if="!keyword" :banners="banners" />
    <CategoryNav v-model="activeCategory" :categories="categories" />
    <p v-if="keyword" class="search-hint">
      搜索“{{ keyword }}”找到 {{ filtered.length }} 条结果
    </p>
    <VideoGrid :videos="visibleVideos" />
    <div v-if="hasMore" class="load-more">
      <el-button round size="large" plain @click="visibleCount += 12">加载更多</el-button>
    </div>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px 0 40px;
}

.search-hint {
  margin: 0;
  font-size: 14px;
  color: var(--el-text-color-secondary);
}

.load-more {
  display: flex;
  justify-content: center;
  padding-top: 4px;
}
</style>
