<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { VideoPause, VideoPlay } from '@element-plus/icons-vue';

import StateEmpty from '@/components/StateEmpty.vue';
import { findPodcast, podcastEpisodes } from '@/mock/media';
import { usePlayerStore, type Track } from '@/stores/player';
import type { PodcastEpisode } from '@/types/media';
import { formatDateTime, parseClockSeconds } from '@/utils/format';

/** 播客详情与单集列表：单集点击进入底部 GlobalPlayerDock 播放队列 */

const route = useRoute();
const router = useRouter();
const player = usePlayerStore();

const podcastId = computed(() => {
  const id = Number(route.params.id);
  return Number.isFinite(id) ? id : 0;
});

const podcast = computed(() => findPodcast(podcastId.value));
const episodes = computed(() => podcastEpisodes[podcastId.value] ?? []);

function episodeTrackId(id: number): string {
  return `podcast-${podcastId.value}-${id}`;
}

const playingEpisodeId = computed(() => {
  const id = player.currentTrack?.id ?? '';
  return id.startsWith(`podcast-${podcastId.value}-`) ? id : '';
});

function episodeTrack(episode: PodcastEpisode): Track {
  return {
    id: episodeTrackId(episode.id),
    title: episode.title,
    artist: podcast.value?.author ?? '播客',
    album: podcast.value?.title ?? '播客',
    cover: podcast.value?.cover ?? '',
    duration: parseClockSeconds(episode.duration),
  };
}

function isEpisodePlaying(episode: PodcastEpisode): boolean {
  return playingEpisodeId.value === episodeTrackId(episode.id) && player.isPlaying;
}

function playEpisode(episode: PodcastEpisode) {
  const track = episodeTrack(episode);
  if (player.currentTrack?.id === track.id) {
    player.togglePlay();
    return;
  }
  player.playTrack(track);
}

function formatCount(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)}万`;
  }
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }
  return String(value);
}
</script>

<template>
  <div class="podcast-detail-page">
    <div class="inner">
      <StateEmpty v-if="!podcast" description="播客不存在（示例数据）" />
      <template v-else>
        <nav class="breadcrumb">
          <a @click="router.push({ name: 'player' })">播客</a>
          <span class="sep">/</span>
          <span class="current">{{ podcast.title }}</span>
        </nav>

        <section class="info-card glass-effect">
          <img class="info-cover" :src="podcast.cover" :alt="podcast.title" />
          <div class="info-main">
            <h1 class="info-title">
              {{ podcast.title }}
              <span class="demo-chip">示例</span>
            </h1>
            <p class="info-author">{{ podcast.author }}</p>
            <p class="info-desc">{{ podcast.desc }}</p>
            <p class="info-meta">
              <span>{{ podcast.episodeCount }} 集</span>
              <span>更新于 {{ podcast.updatedAt }}</span>
            </p>
          </div>
        </section>

        <section class="episode-card glass-effect">
          <header class="episode-head">
            <h2>单集</h2>
            <span class="count">{{ episodes.length }} 期 · 点击加入底部播放队列</span>
          </header>
          <ul class="episode-list">
            <li
              v-for="episode in episodes"
              :key="episode.id"

              class="episode-item"
              :class="{ playing: playingEpisodeId === episodeTrackId(episode.id) }"
            >
              <div class="episode-main">
                <span class="episode-title ellipsis-1">{{ episode.title }}</span>
                <span class="episode-meta">
                  <span>{{ episode.duration }}</span>
                  <span>{{ formatDateTime(episode.publishDate) }}</span>
                  <span>{{ formatCount(episode.playCount) }} 播放</span>
                </span>
              </div>
              <button type="button" class="play-btn" @click="playEpisode(episode)">
                <el-icon :size="14">
                  <component :is="isEpisodePlaying(episode) ? VideoPause : VideoPlay" />
                </el-icon>
                {{ isEpisodePlaying(episode) ? '暂停' : '播放' }}
              </button>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.podcast-detail-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  color: var(--text-regular);
  cursor: pointer;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .current {
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sep {
  color: var(--text-placeholder);
}

.info-card {
  display: flex;
  gap: 20px;
  padding: 20px;
  border: 1px solid var(--border-line);
  border-radius: 16px;
}

.info-cover {
  width: 150px;
  height: 150px;
  border-radius: 14px;
  object-fit: cover;
  flex: none;
  background: var(--bg-panel-subtle);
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

.demo-chip {
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--bg-hover);
  border: 1px solid var(--border-line);
  font-size: 11px;
  font-weight: 400;
  color: var(--text-secondary);
}

.info-author {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--el-color-primary);
}

.info-desc {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-regular);
}

.info-meta {
  display: flex;
  gap: 14px;
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.episode-card {
  padding: 16px 18px;
  border: 1px solid var(--border-line);
  border-radius: 16px;
}

.episode-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
}

.episode-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.episode-head .count {
  font-size: 11px;
  color: var(--text-secondary);
}

.episode-list {
  margin: 0;
  padding: 6px 0 0;
  list-style: none;
}

.episode-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 8px;
  border-radius: 10px;
  transition: background 0.15s;
}

.episode-item:hover {
  background: var(--bg-hover);
}

.episode-item.playing {
  background: var(--bg-active);
}

.episode-main {
  flex: 1;
  min-width: 0;
}

.episode-title {
  display: block;
  font-size: 13px;
  color: var(--text-primary);
}

.episode-item.playing .episode-title {
  color: var(--el-color-primary);
  font-weight: 600;
}

.episode-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.play-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 5px 14px;
  border: 1px solid var(--border-line);
  border-radius: 999px;
  background: var(--bg-panel);
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
  transition: all 0.15s var(--ease-smooth);
}

.play-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.episode-item.playing .play-btn {
  border-color: var(--el-color-primary);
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

