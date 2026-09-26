<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Headset, Star, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import {
  addPodcastEpisodePlay,
  getPodcast,
  getPodcastEpisodes,
  togglePodcastSubscribe,
} from '@/api/modules/podcast';
import { findPodcast, podcastEpisodes } from '@/mock/media';
import { makeCover } from '@/mock/portal';
import { useAuthStore } from '@/stores/auth';
import { formatCount } from '@/utils/format';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/podcast';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

interface UIPodcast {
  id: string;
  title: string;
  author: string;
  desc: string;
  cover: string;
  episodeCount: number;
  subscribeCount: number;
  subscribed: boolean;
  updatedAt: string;
}

interface UIEpisode {
  id: string;
  title: string;
  duration: string;
  publishDate: string;
  playCount: number;
  audioUrl?: string;
}

const podcast = ref<UIPodcast | null>(null);
const episodes = ref<UIEpisode[]>([]);
const isRealApi = ref(false);
const loading = ref(false);
const currentPlaying = ref<string | null>(null);

function formatSeconds(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function initMock(idNum: number) {
  isRealApi.value = false;
  const mock = findPodcast(idNum);
  if (!mock) {
    podcast.value = null;
    return;
  }
  podcast.value = {
    id: String(mock.id),
    title: mock.title,
    author: mock.author,
    desc: mock.desc,
    cover: mock.cover,
    episodeCount: mock.episodeCount,
    subscribeCount: 0,
    subscribed: false,
    updatedAt: mock.updatedAt,
  };
  const eps = podcastEpisodes[idNum] ?? [];
  episodes.value = eps.map((e) => ({
    id: String(e.id),
    title: e.title,
    duration: e.duration,
    publishDate: e.publishDate,
    playCount: e.playCount,
  }));
}

async function loadData() {
  const paramId = String(route.params.id || '');
  if (!paramId) return;

  const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(paramId);
  if (!isGuid) {
    initMock(Number(paramId) || 1);
    return;
  }

  loading.value = true;
  try {
    const data: PodcastDetailDto = await getPodcast(paramId);
    isRealApi.value = true;
    podcast.value = {
      id: data.id,
      title: data.title,
      author: data.author || '主播',
      desc: data.description || '暂无简介',
      cover: data.cover || makeCover(90),
      episodeCount: data.episodeCount,
      subscribeCount: data.subscribeCount,
      subscribed: data.subscribed,
      updatedAt: data.updatedAt ? new Date(data.updatedAt).toLocaleDateString() : '最近',
    };

    try {
      const epRes = await getPodcastEpisodes(data.id, { pageIndex: 1, pageSize: 50 });
      episodes.value = epRes.items.map((e: PodcastEpisodeDto) => ({
        id: e.id,
        title: e.title,
        duration: formatSeconds(e.durationSeconds),
        publishDate: e.publishDate ? new Date(e.publishDate).toLocaleDateString() : '最近',
        playCount: e.playCount,
        audioUrl: e.audioUrl,
      }));
    } catch {
      /* ignore */
    }
  } catch {
    initMock(1);
  } finally {
    loading.value = false;
  }
}

async function handleSubscribe() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!podcast.value) return;

  if (isRealApi.value) {
    try {
      const res = await togglePodcastSubscribe(podcast.value.id);
      podcast.value.subscribed = res.active;
      podcast.value.subscribeCount = res.count;
      ElMessage.success(res.active ? '订阅成功' : '已取消订阅');
    } catch {
      ElMessage.error('操作失败');
    }
    return;
  }
  podcast.value.subscribed = !podcast.value.subscribed;
  ElMessage.success(podcast.value.subscribed ? '已模拟订阅' : '已取消模拟订阅');
}

async function play(episode: UIEpisode) {
  if (isRealApi.value) {
    void addPodcastEpisodePlay(episode.id);
    episode.playCount++;
    currentPlaying.value = episode.audioUrl || null;
    ElMessage.success(`正在播放「${episode.title}」`);
    return;
  }
  ElMessage.info(`示例单集「${episode.title}」，暂无真实音频源`);
}

watch(() => route.params.id, () => void loadData());
onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <StateEmpty v-if="!podcast" description="播客不存在" />
    <template v-else>
      <nav class="breadcrumb">
        <router-link to="/podcast">播客</router-link>
      </nav>

      <section class="info-card">
        <img class="info-cover" :src="podcast.cover" :alt="podcast.title" />
        <div class="info-main">
          <h1 class="info-title">
            {{ podcast.title }}
            <span v-if="!isRealApi" class="demo-tag">示例</span>
          </h1>
          <p class="info-author">
            <el-icon :size="14"><Headset /></el-icon>
            {{ podcast.author }}
          </p>
          <p class="info-desc">{{ podcast.desc }}</p>
          <p class="info-meta">
            <span>{{ podcast.episodeCount }} 期</span>
            <span>更新于 {{ podcast.updatedAt }}</span>
            <span v-if="isRealApi">· {{ podcast.subscribeCount }} 订阅</span>
          </p>
          <div class="info-actions">
            <button
              type="button"
              class="sub-btn"
              :class="{ active: podcast.subscribed }"
              @click="handleSubscribe"
            >
              <el-icon :size="14"><Star /></el-icon>
              {{ podcast.subscribed ? '已订阅' : '订阅播客' }}
            </button>
          </div>
        </div>
      </section>

      <section v-if="currentPlaying" class="player-bar">
        <audio :src="currentPlaying" controls autoplay class="audio-player" />
      </section>

      <section class="episode-card">
        <h2 class="card-title">单集（{{ episodes.length }}）</h2>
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
            <button type="button" class="play-btn" @click="play(episode)">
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
