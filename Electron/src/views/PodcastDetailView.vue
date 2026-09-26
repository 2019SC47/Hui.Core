<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { VideoPause, VideoPlay } from '@element-plus/icons-vue';

import * as podcastApi from '@/api/modules/podcast';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { usePlayerStore, type Track } from '@/stores/player';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/media';
import { formatClock, formatDateTime } from '@/utils/format';

/** 播客详情与单集列表：真实接口，单集带 audioUrl 进入底部播放坞真实播放 */

const EPISODE_PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const player = usePlayerStore();

const detail = ref<PodcastDetailDto | null>(null);
const episodes = ref<PodcastEpisodeDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const detailLoading = ref(false);
const episodesLoading = ref(false);
const error = ref('');
const subscribing = ref(false);

const podcastId = computed(() => String(route.params.id ?? ''));
const hasMore = computed(() => episodes.value.length < total.value);
const playingEpisodeId = computed(() => {
  const id = player.currentTrack?.id ?? '';
  return id.startsWith(`podcast-${podcastId.value}-`) ? id : '';
});

async function loadDetail() {
  detailLoading.value = true;
  error.value = '';
  try {
    detail.value = await podcastApi.getPodcast(podcastId.value);
  } catch {
    error.value = '播客不存在或加载失败';
  } finally {
    detailLoading.value = false;
  }
}

async function loadEpisodes(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    episodesLoading.value = true;
  }
  try {
    const page = await podcastApi.getEpisodes(podcastId.value, pageIndex.value, EPISODE_PAGE_SIZE);
    episodes.value = pageIndex.value === 1 ? page.items : [...episodes.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    error.value = '单集加载失败，请稍后重试';
  } finally {
    episodesLoading.value = false;
  }
}

function loadMoreEpisodes() {
  pageIndex.value += 1;
  void loadEpisodes();
}

async function toggleSubscribe() {
  if (!detail.value || subscribing.value) return;
  subscribing.value = true;
  try {
    const result = await podcastApi.toggleSubscribe(detail.value.id);
    detail.value.subscribed = result.active;
    detail.value.subscribeCount = result.count;
  } finally {
    subscribing.value = false;
  }
}

function episodeTrack(episode: PodcastEpisodeDto): Track {
  return {
    id: `podcast-${episode.podcastId}-${episode.id}`,
    title: episode.title,
    artist: detail.value?.author ?? '播客',
    album: detail.value?.title ?? '播客',
    cover: detail.value?.cover ?? '',
    duration: episode.durationSeconds,
    url: episode.audioUrl,
  };
}

function isEpisodePlaying(episode: PodcastEpisodeDto): boolean {
  return playingEpisodeId.value === `podcast-${episode.podcastId}-${episode.id}` && player.isPlaying;
}

function playEpisode(episode: PodcastEpisodeDto) {
  if (!episode.audioUrl) {
    ElMessage.warning('该单集暂无音频资源');
    return;
  }
  const track = episodeTrack(episode);
  if (player.currentTrack?.id === track.id) {
    player.togglePlay();
    return;
  }
  player.playTrack(track);
  episode.playCount += 1;
  // 播放计数上报失败不影响收听
  podcastApi.addEpisodePlay(episode.id).catch(() => {});
}

function formatCount(value: number): string {
  return value >= 10000 ? `${(value / 10000).toFixed(1)}万` : String(value);
}

onMounted(() => {
  void loadDetail();
  void loadEpisodes(true);
});
</script>
<template>
  <div class="podcast-detail-page">
    <div class="inner">
      <StateLoading v-if="detailLoading" :rows="4" />
      <StateError v-else-if="error && !detail" :description="error" @retry="loadDetail" />
      <StateEmpty v-else-if="!detail" description="播客不存在" />
      <template v-else>
        <nav class="breadcrumb">
          <a @click="router.push({ name: 'player' })">播客</a>
          <span class="sep">/</span>
          <span class="current">{{ detail.title }}</span>
        </nav>

        <section class="info-card glass-effect">
          <img v-if="detail.cover" class="info-cover" :src="detail.cover" :alt="detail.title" />
          <div v-else class="info-cover info-cover-placeholder">
            <i class="iconfont icon-yy" />
          </div>
          <div class="info-main">
            <div class="title-row">
              <h1 class="info-title">{{ detail.title }}</h1>
              <button
                class="subscribe-btn"
                :class="{ active: detail.subscribed }"
                type="button"
                :disabled="subscribing"
                @click="toggleSubscribe"
              >
                {{ detail.subscribed ? '已订阅' : '订阅' }}
              </button>
            </div>
            <p class="info-author">{{ detail.author }}</p>
            <p class="info-desc">{{ detail.description || '暂无简介' }}</p>
            <p class="info-meta">
              <span>{{ detail.episodeCount }} 集</span>
              <span>{{ detail.subscribeCount }} 订阅</span>
              <span v-if="detail.updatedAt">更新 {{ detail.updatedAt.slice(0, 10) }}</span>
            </p>
          </div>
        </section>

        <section class="episode-card glass-effect">
          <header class="episode-head">
            <h2>单集</h2>
            <span class="count">{{ total }} 期 · 点击播放底部播放坞出声</span>
          </header>
          <StateLoading v-if="episodesLoading && !episodes.length" :rows="4" />
          <StateEmpty v-else-if="!episodes.length" description="暂无单集" />
          <ul v-else class="episode-list">
            <li
              v-for="episode in episodes"
              :key="episode.id"
              class="episode-item"
              :class="{ playing: playingEpisodeId === `podcast-${episode.podcastId}-${episode.id}` }"
            >
              <div class="episode-main">
                <span class="episode-title ellipsis-1">{{ episode.title }}</span>
                <span class="episode-meta">
                  <span>{{ formatClock(episode.durationSeconds) }}</span>
                  <span v-if="episode.publishDate">{{ formatDateTime(episode.publishDate) }}</span>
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
          <div v-if="hasMore" class="load-more">
            <el-button size="small" :loading="episodesLoading" @click="loadMoreEpisodes">
              加载更多
            </el-button>
          </div>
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
  gap: 16px;
  max-width: 960px;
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
  cursor: pointer;
  color: var(--text-secondary);
  transition: color 0.15s ease;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  opacity: 0.5;
}

.breadcrumb .current {
  color: var(--text-primary);
  font-weight: 500;
}

.info-card {
  display: flex;
  gap: 20px;
  padding: 20px;
  border: 1px solid var(--border-line);
  border-radius: 16px;
}

.info-cover {
  width: 140px;
  height: 140px;
  border-radius: 12px;
  object-fit: cover;
  flex: none;
  background: var(--bg-panel-subtle);
}

.info-cover-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-placeholder);
}

.info-cover-placeholder .iconfont {
  font-size: 56px;
}

.info-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.info-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.subscribe-btn {
  padding: 6px 14px;
  border-radius: 18px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-primary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.18s ease;
  flex: none;
}

.subscribe-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.subscribe-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.info-author {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--el-color-primary);
}

.info-desc {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.info-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: auto 0 0;
  padding-top: 12px;
  font-size: 11px;
  color: var(--text-secondary);
}

.episode-card {
  display: flex;
  flex-direction: column;
  padding: 20px;
  border: 1px solid var(--border-line);
  border-radius: 16px;
}

.episode-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 12px;
}

.episode-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.episode-head .count {
  font-size: 12px;
  color: var(--text-secondary);
}

.episode-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.episode-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-panel-subtle);
  border: 1px solid transparent;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.episode-item:hover {
  background: var(--bg-panel);
  border-color: var(--border-line);
}

.episode-item.playing {
  background: var(--bg-panel);
  border-color: var(--el-color-primary);
}

.episode-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.episode-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.episode-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11px;
  color: var(--text-secondary);
}

.play-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 16px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-primary);
  font-size: 12px;
  cursor: pointer;
  flex: none;
  transition: all 0.15s ease;
}

.play-btn:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.episode-item.playing .play-btn {
  background: var(--el-color-primary);
  color: #fff;
  border-color: var(--el-color-primary);
}

.load-more {
  display: flex;
  justify-content: center;
  padding-top: 12px;
}
</style>

