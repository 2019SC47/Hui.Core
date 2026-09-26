<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Search } from '@element-plus/icons-vue';

import * as podcastApi from '@/api/modules/podcast';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import type { PodcastDto } from '@/types/media';

/** 播客列表：接入 Core /v1/podcasts 真实接口 */

const PAGE_SIZE = 24;

const router = useRouter();
const podcasts = ref<PodcastDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const keywordInput = ref('');
const keyword = ref('');
const loading = ref(false);
const loadingMore = ref(false);
const error = ref('');

const hasMore = computed(() => podcasts.value.length < total.value);

async function load(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  error.value = '';
  try {
    const page = await podcastApi.getPodcasts({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      keyword: keyword.value || undefined,
    });
    podcasts.value = pageIndex.value === 1 ? page.items : [...podcasts.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    error.value = '播客加载失败，请检查网络后重试';
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function search() {
  keyword.value = keywordInput.value.trim();
  void load(true);
}

function loadMore() {
  pageIndex.value += 1;
  void load();
}

function openDetail(id: string) {
  void router.push({ name: 'podcast-detail', params: { id } });
}

onMounted(() => {
  void load(true);
});
</script>

<template>
  <div class="podcast-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">播客</h2>
          <p class="page-subtitle">专辑与单集接入底部播放坞，可排队连播</p>
        </div>
        <el-input
          v-model="keywordInput"
          class="search"
          size="small"
          placeholder="搜索播客..."
          :prefix-icon="Search"
          clearable
          @keyup.enter="search"
          @clear="search"
        />
      </header>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="load(true)" />
      <StateEmpty
        v-else-if="!podcasts.length"
        :description="keyword ? `没有匹配「${keyword}」的播客` : '暂无播客专辑'"
      />

      <template v-else>
        <div class="grid">
          <article
            v-for="podcast in podcasts"
            :key="podcast.id"
            class="card glass-effect"
            @click="openDetail(podcast.id)"
          >
            <img
              v-if="podcast.cover"
              class="cover"
              :src="podcast.cover"
              :alt="podcast.title"
              loading="lazy"
            />
            <div v-else class="cover cover-placeholder">
              <i class="iconfont icon-yy" />
            </div>
            <div class="card-body">
              <h3 class="title ellipsis-1">{{ podcast.title }}</h3>
              <p class="author">{{ podcast.author }}</p>
              <p class="desc ellipsis-2">{{ podcast.description || '暂无简介' }}</p>
              <p class="meta">
                <span>{{ podcast.episodeCount }} 集</span>
                <span>{{ podcast.subscribeCount }} 订阅</span>
                <span v-if="podcast.updatedAt">更新 {{ podcast.updatedAt.slice(0, 10) }}</span>
              </p>
            </div>
          </article>
        </div>

        <div v-if="hasMore" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.podcast-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1040px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.search {
  width: 220px;
  flex: none;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}

.card {
  display: flex;
  flex-direction: column;
  padding: 14px;
  border: 1px solid var(--border-line);
  border-radius: 16px;
  cursor: pointer;
  transition: transform 0.18s var(--ease-smooth), box-shadow 0.18s var(--ease-smooth);
}

.card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-md);
}

.cover {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 12px;
  object-fit: cover;
  background: var(--bg-panel-subtle);
}

.cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-placeholder);
}

.cover-placeholder .iconfont {
  font-size: 44px;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
}

.title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.author {
  margin: 0;
  font-size: 12px;
  color: var(--el-color-primary);
}

.desc {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 8px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 4px 0 8px;
}
</style>

