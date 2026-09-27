<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import VideoCard from '@/components/VideoCard.vue';
import { getCategories, getVideos } from '@/api/modules/video';
import type { VideoCategoryDto, VideoDto } from '@/types/video';

const route = useRoute();
const router = useRouter();

const categories = ref<VideoCategoryDto[]>([]);
const activeCategory = ref<string>((route.query.cat as string) || 'all');
const activeSort = ref<string>((route.query.sort as string) || 'latest');

const list = ref<VideoDto[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const pageSize = ref(20);

const loading = ref(false);
const error = ref(false);

const sortOptions = [
  { label: '最新发布', value: 'latest' },
  { label: '最多播放', value: 'views' },
  { label: '最多点赞', value: 'likes' },
];

async function loadCategories() {
  try {
    const cats = await getCategories();
    categories.value = cats || [];
  } catch {
    categories.value = [];
  }
}

async function loadData() {
  loading.value = true;
  error.value = false;
  try {
    const res = await getVideos({
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      sort: activeSort.value,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });
    list.value = res.items || [];
    totalCount.value = res.totalCount || 0;
  } catch {
    list.value = [];
    totalCount.value = 0;
    error.value = true;
  } finally {
    loading.value = false;
  }
}

function handleCategoryChange(catId: string) {
  if (activeCategory.value === catId) return;
  activeCategory.value = catId;
  pageIndex.value = 1;
  updateRoute();
  void loadData();
}

function handleSortChange(sort: string) {
  if (activeSort.value === sort) return;
  activeSort.value = sort;
  pageIndex.value = 1;
  updateRoute();
  void loadData();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadData();
}

function updateRoute() {
  router.replace({
    query: {
      ...route.query,
      cat: activeCategory.value === 'all' ? undefined : activeCategory.value,
      sort: activeSort.value === 'latest' ? undefined : activeSort.value,
    },
  });
}

onMounted(() => {
  void loadCategories();
  void loadData();
});
</script>

<template>
  <PageContainer>
    <div class="channel-header">
      <div class="header-left">
        <h1 class="page-title">视频频道</h1>
        <span class="page-sub">发现全站高质量数字影像与原创作品</span>
      </div>

      <!-- 排序过滤 -->
      <div class="sort-selector">
        <button
          v-for="opt in sortOptions"
          :key="opt.value"
          type="button"
          class="sort-btn"
          :class="{ active: activeSort === opt.value }"
          @click="handleSortChange(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- 分类标签 -->
    <div v-if="categories.length" class="category-tabs">
      <button
        type="button"
        class="cat-chip"
        :class="{ active: activeCategory === 'all' }"
        @click="handleCategoryChange('all')"
      >
        全部
      </button>
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        class="cat-chip"
        :class="{ active: activeCategory === cat.id }"
        @click="handleCategoryChange(cat.id)"
      >
        {{ cat.name }}
      </button>
    </div>

    <!-- 状态展示 -->
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="error" message="视频列表加载失败，请检查网络" @retry="loadData" />
    <StateEmpty v-else-if="!list.length" description="暂无符合条件的视频投稿" />

    <template v-else>
      <div class="video-grid">
        <VideoCard v-for="video in list" :key="video.id" :video="video" />
      </div>

      <div v-if="totalCount > pageSize" class="pagination-wrap">
        <Pagination
          :total="totalCount"
          :page-index="pageIndex"
          :page-size="pageSize"
          @change="handlePageChange"
        />
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.channel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-sub {
  font-size: 13px;
  color: var(--text-secondary);
}

.sort-selector {
  display: flex;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 3px;
  gap: 2px;
}

.sort-btn {
  padding: 5px 12px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sort-btn:hover {
  color: var(--el-color-primary);
}

.sort-btn.active {
  background: var(--el-color-primary);
  color: #fff;
  font-weight: 600;
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 22px;
}

.cat-chip {
  padding: 6px 15px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.cat-chip:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.cat-chip.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
}

.pagination-wrap {
  margin-top: 32px;
  display: flex;
  justify-content: center;
}

@media (max-width: 600px) {
  .channel-header {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
