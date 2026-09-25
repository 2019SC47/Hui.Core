<script setup lang="ts">
import { useRouter } from 'vue-router';

import PageContainer from '@/components/PageContainer.vue';
import { podcasts } from '@/mock/media';

/** 播客列表（M7 mock）：Core 暂无 Podcast 模块 */

const router = useRouter();

function openDetail(id: number) {
  router.push(`/podcast/${id}`);
}
</script>

<template>
  <PageContainer>
    <section class="podcast-head">
      <h1 class="page-title">播客</h1>
      <span class="demo-tag">示例数据</span>
    </section>

    <div class="podcast-grid">
      <article v-for="podcast in podcasts" :key="podcast.id" class="podcast-card" @click="openDetail(podcast.id)">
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
