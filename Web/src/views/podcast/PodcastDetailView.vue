<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Headset, Star, VideoPause, VideoPlay } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  addPodcastEpisodePlay,
  getPodcast,
  getPodcastEpisodes,
  togglePodcastSubscribe,
} from '@/api/modules/podcast';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatDuration } from '@/utils/format';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/podcast';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const podcast = ref<PodcastDetailDto | null>(null);
const episodes = ref<PodcastEpisodeDto[]>([]);
const loading = ref(true);
const error = ref(false);
const coverFailed = ref(false);
const currentPlaying = ref<string | null>(null);
const currentPlayingTitle = ref('');
const currentPlayingEpisodeId = ref<string | null>(null);
const audioRef = ref<HTMLAudioElement | null>(null);

async function loadData() {
  const paramId = String(route.params.id || '');
  if (!paramId) {
    podcast.value = null;
    loading.value = false;
    return;
  }

  loading.value = true;
  error.value = false;
  coverFailed.value = false;
  try {
    const data = await getPodcast(paramId);
    podcast.value = data;

    try {
      const epRes = await getPodcastEpisodes(data.id, { pageIndex: 1, pageSize: 50 });
      episodes.value = epRes.items || [];
    } catch {
      episodes.value = [];
    }
  } catch {
    podcast.value = null;
    error.value = true;
  } finally {
    loading.value = false;
  }
}

async function handleSubscribe() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后订阅播客');
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!podcast.value) return;

  try {
    const res = await togglePodcastSubscribe(podcast.value.id);
    podcast.value.subscribed = res.active;
    podcast.value.subscribeCount = res.count;
    ElMessage.success(res.active ? '订阅成功' : '已取消订阅');
  } catch {
    ElMessage.error('操作失败');
  }
}

function play(episode: PodcastEpisodeDto) {
  if (!episode.audioUrl) {
    ElMessage.info(`单集「${episode.title}」暂未配置音频文件`);
    return;
  }
  void addPodcastEpisodePlay(episode.id);
  episode.playCount++;
  currentPlayingEpisodeId.value = episode.id;
  currentPlaying.value = episode.audioUrl;
  currentPlayingTitle.value = episode.title;
  ElMessage.success(`正在播放「${episode.title}」`);
}

onBeforeUnmount(() => {
  if (audioRef.value) {
    audioRef.value.pause();
    audioRef.value.src = '';
  }
  currentPlaying.value = null;
  currentPlayingTitle.value = '';
  currentPlayingEpisodeId.value = null;
});

watch(() => route.params.id, () => void loadData());
onMounted(() => void loadData());
</script>

<template>
  <PageContainer>
    <StateLoading v-if="loading" :rows="4" />
    <StateError v-else-if="error" message="播客加载失败或内容不存在" @retry="loadData" />
    <StateEmpty v-else-if="!podcast" description="播客不存在" />

    <template v-else>
      <nav class="breadcrumb">
        <router-link to="/podcast">播客声音</router-link>
        <span class="sep">/</span>
        <span class="current ellipsis-1">{{ podcast.title }}</span>
      </nav>

      <!-- 播客基本信息 -->
      <section class="info-card">
        <div class="cover-box">
          <img
            v-if="podcast.cover && !coverFailed"
            class="info-cover"
            :src="podcast.cover"
            :alt="podcast.title"
            @error="coverFailed = true"
          />
          <div v-else class="info-cover-placeholder">🎙️</div>
        </div>
        <div class="info-main">
          <h1 class="info-title">{{ podcast.title }}</h1>
          <p class="info-author">
            <el-icon :size="14"><Headset /></el-icon>
            <span>主播：{{ podcast.author || 'PEMS 声音创作者' }}</span>
          </p>
          <p class="info-desc">{{ podcast.description || '暂无详细节目简介' }}</p>
          <p class="info-meta">
            <span>{{ podcast.episodeCount }} 期节目</span>
            <span>{{ formatCount(podcast.subscribeCount) }} 位听友订阅</span>
            <span v-if="podcast.updatedAt">更新于 {{ podcast.updatedAt.slice(0, 10) }}</span>
          </p>
          <div class="info-actions">
            <button
              type="button"
              class="sub-btn"
              :class="{ active: podcast.subscribed }"
              @click="handleSubscribe"
            >
              <el-icon :size="14"><Star /></el-icon>
              <span>{{ podcast.subscribed ? '已订阅' : '订阅播客' }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 播放控制条 -->
      <section v-if="currentPlaying" class="player-bar">
        <div class="player-title">正在播放：{{ currentPlayingTitle }}</div>
        <audio ref="audioRef" :src="currentPlaying" controls autoplay class="audio-player" />
      </section>

      <!-- 单集列表 -->
      <section class="episode-card">
        <h2 class="card-title">全部单集（{{ episodes.length }}）</h2>
        <StateEmpty v-if="!episodes.length" description="该播客暂未发布音频单集" />
        <ul v-else class="episode-list">
          <li
            v-for="episode in episodes"
            :key="episode.id"
            class="episode-item"
            :class="{ 'is-playing': currentPlayingEpisodeId === episode.id }"
          >
            <div class="episode-main">
              <span class="episode-title" :title="episode.title">{{ episode.title }}</span>
              <span class="episode-meta">
                <span>{{ formatDuration(episode.durationSeconds) }}</span>
                <span v-if="episode.publishDate">发布于 {{ episode.publishDate.slice(0, 10) }}</span>
                <span>{{ formatCount(episode.playCount) }} 次播放</span>
              </span>
            </div>
            <button
              type="button"
              class="play-btn"
              :class="{ 'is-playing': currentPlayingEpisodeId === episode.id }"
              @click="play(episode)"
            >
              <el-icon :size="14">
                <component :is="currentPlayingEpisodeId === episode.id ? VideoPause : VideoPlay" />
              </el-icon>
              <span>{{ currentPlayingEpisodeId === episode.id ? '播放中' : '播放' }}</span>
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
  margin-bottom: 14px;
  font-size: 13px;
  color: var(--text-secondary);
}

.breadcrumb a {
  color: var(--text-regular);
  text-decoration: none;
}

.breadcrumb a:hover {
  color: var(--el-color-primary);
}

.breadcrumb .sep {
  color: var(--el-border-color);
}

.info-card {
  display: flex;
  gap: 24px;
  padding: 24px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.cover-box {
  width: 160px;
  height: 160px;
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.info-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.info-cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 52px;
}

.info-main {
  flex: 1;
  min-width: 0;
}

.info-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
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
  gap: 16px;
  margin: 12px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.info-actions {
  margin-top: 16px;
}

.sub-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.sub-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.sub-btn.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.player-bar {
  margin-top: 16px;
  padding: 14px 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 10px;
}

.player-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-color-primary);
  margin-bottom: 8px;
}

.audio-player {
  width: 100%;
  height: 36px;
}

.episode-card {
  margin-top: 16px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
}

.card-title {
  margin: 0 0 12px;
  font-size: 16px;
  font-weight: 600;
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
  gap: 14px;
  padding: 12px 10px;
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
  transition: all 0.15s;
}

.play-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

@media (max-width: 700px) {
  .info-card {
    flex-direction: column;
    padding: 16px;
  }

  .cover-box {
    width: 120px;
    height: 120px;
  }
}
</style>
