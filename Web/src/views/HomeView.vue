<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import CategoryNav from '@/components/CategoryNav.vue';
import ChannelGrid from '@/components/ChannelGrid.vue';
import HeroCarousel from '@/components/HeroCarousel.vue';
import LiveCard from '@/components/LiveCard.vue';
import RankList from '@/components/RankList.vue';
import VideoGrid from '@/components/VideoGrid.vue';
import {
  banners,
  categories,
  channelEntries,
  liveRooms,
  rankList,
  videos,
} from '@/mock/portal';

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
    <CategoryNav v-model="activeCategory" :categories="categories" />
    <div class="main-area">
      <div class="feed">
        <p v-if="keyword" class="search-hint">
          搜索“{{ keyword }}”找到 {{ filtered.length }} 条结果
        </p>
        <VideoGrid :videos="visibleVideos" />
        <div v-if="hasMore" class="load-more">
          <button type="button" class="load-btn" @click="visibleCount += 12">加载更多</button>
        </div>
      </div>
      <aside class="side">
        <HeroCarousel :banners="banners" />
        <ChannelGrid :entries="channelEntries" />
        <RankList :items="rankList" />
        <LiveCard :rooms="liveRooms" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 16px 0 40px;
}

.main-area {
  display: flex;
  align-items: flex-start;
  gap: 24px;
}

.feed {
  flex: 1;
  min-width: 0;
}

.search-hint {
  margin: 0 0 12px;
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
  background: #fff;
  font-size: 14px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  transition: all 0.2s ease;
}

.load-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 320px;
  flex-shrink: 0;
}

@media (max-width: 1100px) {
  .side {
    display: none;
  }
}
</style>
