<script setup lang="ts">
import { useRouter } from 'vue-router';

import { podcasts } from '@/mock/media';

/** 播客列表：Core 暂无 Podcast 模块，先用本地 mock 出页面骨架，接口落地后替换数据源 */

const router = useRouter();

function openDetail(id: number) {
  void router.push({ name: 'podcast-detail', params: { id } });
}
</script>

<template>
  <div class="podcast-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">播客</h2>
          <p class="page-subtitle">专辑与单集接入底部播放坞，可排队连播</p>
        </div>
        <span class="demo-chip">示例数据</span>
      </header>

      <div class="grid">
        <article
          v-for="podcast in podcasts"
          :key="podcast.id"
          class="card glass-effect"
          @click="openDetail(podcast.id)"
        >
          <img class="cover" :src="podcast.cover" :alt="podcast.title" loading="lazy" />
          <div class="card-body">
            <h3 class="title ellipsis-1">{{ podcast.title }}</h3>
            <p class="author">{{ podcast.author }}</p>
            <p class="desc ellipsis-2">{{ podcast.desc }}</p>
            <p class="meta">
              <span>{{ podcast.episodeCount }} 集</span>
              <span>更新于 {{ podcast.updatedAt }}</span>
            </p>
          </div>
        </article>
      </div>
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

.demo-chip {
  flex: none;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--bg-hover);
  border: 1px solid var(--border-line);
  font-size: 11px;
  color: var(--text-secondary);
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
  gap: 12px;
  margin: 8px 0 0;
  font-size: 11px;
  color: var(--text-secondary);
}
</style>
