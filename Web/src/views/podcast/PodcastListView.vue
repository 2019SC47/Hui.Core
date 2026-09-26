<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import PageContainer from '@/components/PageContainer.vue';
import { getPodcastCategories, getPodcasts } from '@/api/modules/podcast';
import { podcasts as mockPodcasts } from '@/mock/media';
import { makeCover } from '@/mock/portal';
import type { PodcastCategoryDto, PodcastDto } from '@/types/podcast';

const router = useRouter();

interface UIPodcast {
  id: string;
  title: string;
  author: string;
  desc: string;
  cover: string;
  episodeCount: number;
  updatedAt: string;
}

const list = ref<UIPodcast[]>([]);
const categories = ref<PodcastCategoryDto[]>([]);
const activeCategory = ref<string>('all');
const isRealApi = ref(false);
const loading = ref(false);

function initMock() {
  isRealApi.value = false;
  list.value = mockPodcasts.map((p) => ({
    id: String(p.id),
    title: p.title,
    author: p.author,
    desc: p.desc,
    cover: p.cover,
    episodeCount: p.episodeCount,
    updatedAt: p.updatedAt,
  }));
}

async function loadData() {
  loading.value = true;
  try {
    const cats = await getPodcastCategories();
    categories.value = cats;

    const res = await getPodcasts({
      categoryId: activeCategory.value === 'all' ? undefined : activeCategory.value,
      pageIndex: 1,
      pageSize: 30,
    });

    if (res && res.items.length > 0) {
      isRealApi.value = true;
      list.value = res.items.map((p: PodcastDto) => ({
        id: p.id,
        title: p.title,
        author: p.author || '主播',
        desc: p.description || '暂无简介',
        cover: p.cover || makeCover(90),
        episodeCount: p.episodeCount,
        updatedAt: p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : '最近',
      }));
    } else {
      initMock();
    }
  } catch {
    initMock();
  } finally {
    loading.value = false;
  }
}

function openDetail(id: string) {
  router.push(`/podcast/${id}`);
}

watch(activeCategory, () => {
  if (isRealApi.value) {
    void loadData();
  }
});

onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <section class="podcast-head">
      <h1 class="page-title">播客</h1>
      <span v-if="!isRealApi" class="demo-tag">示例数据</span>
    </section>

    <div v-if="categories.length" class="category-tabs">
      <button
        type="button"
        class="cat-chip"
        :class="{ active: activeCategory === 'all' }"
        @click="activeCategory = 'all'"
      >
        全部
      </button>
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        class="cat-chip"
        :class="{ active: activeCategory === cat.id }"
        @click="activeCategory = cat.id"
      >
        {{ cat.name }}
      </button>
    </div>

    <div class="podcast-grid">
      <article v-for="podcast in list" :key="podcast.id" class="podcast-card" @click="openDetail(podcast.id)">
        <img class="podcast-cover" :src="podcast.cover" :alt="podcast.title" loading="lazy" />
        <div class="podcast-main">
          <h2 class="podcast-title">{{ podcast.title }}</h2>
          <p class="podcast-author">{{ podcast.author }}</p>
          <p class="podcast-desc">{{ podcast.desc }}</p>
          <p class="podcast-meta">
            <span>{{ podcast.episodeCount }} 期</span>
            <span>更新于 {{ podcast.updatedAt }}</span>
          </p>
        </div>
      </article>
    </div>
  </PageContainer>
</template>

<style scoped>
.podcast-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  color: var(--text-primary);
}

.demo-tag {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-fill-color);
  font-size: 11px;
  line-height: 18px;
  color: var(--text-secondary);
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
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
  transition: background-color 0.15s, border-color 0.15s;
}

.podcast-card:hover {
  background: var(--bg-card-hover);
  border-color: var(--el-color-primary-light-5);
}

.podcast-cover {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 10px;
  object-fit: cover;
  background: var(--el-fill-color-light);
}

.podcast-main {
  margin-top: 12px;
}

.podcast-title {
  margin: 0;
  font-size: 15px;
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
</style>
