<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { Plus } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getPodcastCategories, getPodcasts } from '@/api/modules/podcast';
import { useAuthStore } from '@/stores/auth';
import type { PodcastCategoryDto, PodcastDto } from '@/types/podcast';

const router = useRouter();
const auth = useAuthStore();

const list = ref<PodcastDto[]>([]);
const categories = ref<PodcastCategoryDto[]>([]);
const activeCategory = ref<string>('all');
const loading = ref(false);
const error = ref(false);

const pageIndex = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);

const failedCovers = ref(new Set<string>());

async function loadCategories() {
  try {
    const cats = await getPodcastCategories();
    categories.value = cats || [];
  } catch {
    categories.value = [];
  }
}

async function loadData() {
  loading.value = true;
  error.value = false;
  try {
    const res = await getPodcasts({
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });

    list.value = res.items || [];
    totalCount.value = res.totalCount || 0;
    failedCovers.value.clear();
  } catch {
    error.value = true;
    list.value = [];
    totalCount.value = 0;
  } finally {
    loading.value = false;
  }
}

function handleCategoryChange(catId: string) {
  if (activeCategory.value === catId) return;
  activeCategory.value = catId;
  pageIndex.value = 1;
  void loadData();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  void loadData();
}

function openDetail(id: string) {
  router.push(`/podcast/${id}`);
}

function handleCreatePodcast() {
  if (!auth.isLogin) {
    router.push({ path: '/login', query: { redirect: '/podcast/edit' } });
    return;
  }
  router.push('/podcast/edit');
}

onMounted(() => {
  void loadCategories();
  void loadData();
});
</script>

<template>
  <PageContainer>
    <section class="podcast-head">
      <div class="head-left">
        <h1 class="page-title">播客声音</h1>
        <span class="podcast-sub">聆听深度观点与数字音频内容</span>
      </div>
      <button type="button" class="btn-create-podcast" @click="handleCreatePodcast">
        <el-icon :size="14"><Plus /></el-icon>
        <span>创建播客专栏</span>
      </button>
    </section>

    <!-- 分类筛选 -->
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

    <!-- 状态控制 -->
    <StateLoading v-if="loading" :rows="3" />
    <StateError v-else-if="error" message="播客列表加载失败，请检查网络" @retry="loadData" />
    <StateEmpty v-else-if="!list.length" description="暂无相关播客节目" />

    <template v-else>
      <div class="podcast-grid">
        <article
          v-for="podcast in list"
          :key="podcast.id"
          class="podcast-card"
          role="button"
          tabindex="0"
          @click="openDetail(podcast.id)"
          @keydown.enter="openDetail(podcast.id)"
        >
          <div class="cover-wrapper">
            <img
              v-if="podcast.cover && !failedCovers.has(podcast.id)"
              class="podcast-cover"
              :src="podcast.cover"
              :alt="podcast.title"
              loading="lazy"
              @error="failedCovers.add(podcast.id)"
            />
            <div v-else class="podcast-cover-placeholder">
              <span>🎙️</span>
            </div>
          </div>
          <div class="podcast-main">
            <h2 class="podcast-title" :title="podcast.title">{{ podcast.title }}</h2>
            <p class="podcast-author">{{ podcast.author || '主播' }}</p>
            <p class="podcast-desc">{{ podcast.description || '暂无节目简介' }}</p>
            <p class="podcast-meta">
              <span>{{ podcast.episodeCount }} 期节目</span>
              <span v-if="podcast.updatedAt">更新于 {{ podcast.updatedAt.slice(0, 10) }}</span>
            </p>
          </div>
        </article>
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
.podcast-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.head-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.btn-create-podcast {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 18px;
  border-radius: 999px;
  background: var(--el-color-primary);
  border: 1px solid var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-create-podcast:hover {
  background: var(--el-color-primary-light-3);
  border-color: var(--el-color-primary-light-3);
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.podcast-sub {
  font-size: 13px;
  color: var(--text-secondary);
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.cat-chip {
  padding: 6px 14px;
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

.podcast-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}

.podcast-card {
  padding: 14px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, transform 0.15s;
}

.podcast-card:hover,
.podcast-card:focus-visible {
  background: var(--bg-card-hover);
  border-color: var(--el-color-primary);
  transform: translateY(-2px);
  outline: none;
}

.cover-wrapper {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 10px;
  overflow: hidden;
  background: var(--el-fill-color-light);
}

.podcast-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.podcast-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  background: var(--el-fill-color);
}

.podcast-main {
  margin-top: 12px;
}

.podcast-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.podcast-author {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--el-color-primary);
}

.podcast-desc {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.podcast-meta {
  display: flex;
  gap: 12px;
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.pagination-wrap {
  margin-top: 24px;
  display: flex;
  justify-content: center;
}
</style>
