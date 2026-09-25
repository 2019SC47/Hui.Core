<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Headset, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import { findPodcast, podcastEpisodes } from '@/mock/media';
import { formatCount } from '@/utils/format';

/** 播客详情与单集列表（M7 mock） */

const route = useRoute();
const router = useRouter();

const podcastId = computed(() => {
  const id = Number(route.params.id);
  return Number.isFinite(id) ? id : 0;
});
const podcast = computed(() => findPodcast(podcastId.value));
const episodes = computed(() => podcastEpisodes[podcastId.value] ?? []);

function play(title: string) {
  ElMessage.info(`示例单集「${title}」，暂无真实音频源`);
}
</script>

<template>
  <PageContainer>
    <StateEmpty v-if="!podcast" description="播客不存在（示例数据）" />
    <template v-else>
      <nav class="breadcrumb">
        <router-link to="/podcast">播客</router-link>
      </nav>

      <section class="info-card">
        <img class="info-cover" :src="podcast.cover" :alt="podcast.title" />
        <div class="info-main">
          <h1 class="info-title">
            {{ podcast.title }}
            <span class="demo-tag">示例</span>
          </h1>
          <p class="info-author">
            <el-icon :size="14"><Headset /></el-icon>
            {{ podcast.author }}
          </p>
          <p class="info-desc">{{ podcast.desc }}</p>
          <p class="info-meta">
            <span>{{ podcast.episodeCount }} 期</span>
            <span>更新于 {{ podcast.updatedAt }}</span>
          </p>
        </div>
      </section>

      <section class="episode-card">
        <h2 class="card-title">单集</h2>
        <ul class="episode-list">
          <li v-for="episode in episodes" :key="episode.id" class="episode-item">
            <div class="episode-main">
              <span class="episode-title">{{ episode.title }}</span>
              <span class="episode-meta">
                <span>{{ episode.duration }}</span>
                <span>{{ episode.publishDate }}</span>
                <span>{{ formatCount(episode.playCount) }} 播放</span>
              </span>
            </div>
            <button type="button" class="play-btn" @click="play(episode.title)">
              <el-icon :size="14"><VideoPlay /></el-icon>
              播放
            </button>
          </li>
        </ul>
      </section>
    </template>
  </PageContainer>
</template>

<style scoped>
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  color: var(--text-regular);
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.info-card {
  display: flex;
  gap: 20px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.info-cover {
  width: 160px;
  height: 160px;
  border-radius: 12px;
  object-fit: cover;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.info-main {
  flex: 1;
  min-width: 0;
}

.info-title {
  display: flex;
  align-items: center;
  gap: 8px;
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

.info-author {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--el-color-primary);
}

.info-desc {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-regular);
}

.info-meta {
  display: flex;
  gap: 14px;
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.episode-card {
  margin-top: 14px;
  padding: 18px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.card-title {
  margin: 0 0 8px;
  font-size: 16px;
  color: var(--text-primary);
}

.episode-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.episode-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 8px;
  border-radius: 8px;
  transition: background-color 0.15s;
}

.episode-item:hover {
  background: var(--bg-card-hover);
}

.episode-main {
  flex: 1;
  min-width: 0;
}

.episode-title {
  display: block;
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.episode-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.play-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
  flex-shrink: 0;
}

.play-btn:hover {
  border-color: var(--el-color-primary-light-5);
  color: var(--el-color-primary);
}

@media (max-width: 700px) {
  .info-card {
    flex-direction: column;
    padding: 16px;
  }

  .info-cover {
    width: 120px;
    height: 120px;
  }
}
</style>
