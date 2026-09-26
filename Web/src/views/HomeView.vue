<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import CategoryNav from '@/components/CategoryNav.vue';
import HeroBanner from '@/components/HeroBanner.vue';
import VideoGrid from '@/components/VideoGrid.vue';
import { search } from '@/api/modules/search';
import { getVideos } from '@/api/modules/video';
import { categories, makeCover, videos as mockVideos } from '@/mock/portal';
import type { VideoItem } from '@/types/portal';
import type { VideoDto } from '@/types/video';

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
const realSearchResults = ref<VideoItem[] | null>(null);
const realHomeVideos = ref<VideoItem[]>([]);

function formatSeconds(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

async function trySearch(kw: string) {
  if (!kw.trim()) {
    realSearchResults.value = null;
    return;
  }
  try {
    const res = await search({ keyword: kw.trim(), pageIndex: 1, pageSize: 50 });
    if (res && res.items && res.items.length > 0) {
      realSearchResults.value = res.items.map((x) => ({
        id: x.id,
        title: x.title,
        cover: x.cover || makeCover(85),
        duration: '03:30',
        up: x.author || 'PEMS 创作者',
        publishDate: x.time ? new Date(x.time).toLocaleDateString() : '最近',
        playCount: 100,
        danmakuCount: 0,
        likeCount: 0,
        categoryId: 'rec',
      }));
      return;
    }
  } catch {
    /* fallback to mock */
  }
  realSearchResults.value = null;
}

async function loadRealHomeVideos() {
  try {
    const res = await getVideos({ pageIndex: 1, pageSize: 20 });
    if (res && res.items && res.items.length > 0) {
      realHomeVideos.value = res.items.map((v: VideoDto) => ({
        id: v.id,
        title: v.title,
        cover: v.cover || makeCover(90),
        duration: formatSeconds(v.durationSeconds),
        up: v.authorName || '创作者',
        publishDate: v.publishedAt ? new Date(v.publishedAt).toLocaleDateString() : '最近',
        playCount: v.playCount,
        danmakuCount: v.danmakuCount,
        likeCount: v.likeCount,
        categoryId: 'rec',
      }));
    }
  } catch {
    /* fallback */
  }
}

watch(
  () => [route.query.kw, route.query.cat],
  () => {
    keyword.value = readKeyword();
    activeCategory.value = readCategory();
    if (keyword.value) {
      void trySearch(keyword.value);
    } else {
      realSearchResults.value = null;
    }
  },
  { immediate: true },
);

watch([activeCategory, keyword], () => {
  visibleCount.value = 24;
});

const allVideos = computed(() => {
  return [...realHomeVideos.value, ...mockVideos];
});

const filtered = computed(() => {
  if (keyword.value) {
    if (realSearchResults.value !== null) {
      return realSearchResults.value;
    }
    return allVideos.value.filter((video) => video.title.includes(keyword.value));
  }
  if (activeCategory.value === 'hot') {
    return [...allVideos.value].sort((a, b) => b.playCount - a.playCount);
  }
  if (activeCategory.value === 'rec') {
    return allVideos.value;
  }
  return allVideos.value.filter((video) => video.categoryId === activeCategory.value);
});

const visibleVideos = computed(() => filtered.value.slice(0, visibleCount.value));
const hasMore = computed(() => filtered.value.length > visibleCount.value);

onMounted(() => {
  void loadRealHomeVideos();
});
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
  width: 100%;
  overflow-x: hidden;
}

.page-content {
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: 100%;
  max-width: 1500px;
  margin: 0 auto;
  padding: 16px 24px 40px;
  box-sizing: border-box;
}

@media (max-width: 768px) {
  .page-content {
    padding: 12px 14px 30px;
    gap: 14px;
  }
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
