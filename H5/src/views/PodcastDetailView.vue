<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as podcastApi from '@/api/modules/podcast';
import AuthorLine from '@/components/AuthorLine.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/podcast';
import { formatCount, formatDuration, formatTime } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const requireLogin = useRequireLogin();
const auth = useAuthStore();

const podcastId = route.params.id as string;
const podcast = ref<PodcastDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const subscribing = ref(false);
const current = ref<PodcastEpisodeDto | null>(null);
const audio = ref<HTMLAudioElement | null>(null);
const playbackFailed = ref(false);
/** 重试前记下播放位置，load() 会把它归零 */
let resumePosition = 0;
/** 同一页里一集只计一次播放，拖动进度条重播不该刷计数 */
const counted = new Set<string>();

/**
 * 编辑入口按服务端内联 authorId 判定，不等接口报错：
 * 这一页的数据源不是固定已发布（作者能打开自己的草稿），所以跳编辑页不带 status，
 * 由编辑页置未知态并强制用户在保存前确认。
 */
const isAuthor = computed(
  () => auth.isLogin && !!podcast.value && podcast.value.authorId === auth.userId,
);

const { items: episodes, loading: episodesLoading, finished: episodesFinished, error: episodesError, loaded: episodesLoaded, totalCount: episodeTotal, load: loadEpisodes, reload: reloadEpisodes } =
  usePagedList<PodcastEpisodeDto>((pageIndex, pageSize) =>
    podcastApi.getEpisodes(podcastId, pageIndex, pageSize),
  );

const durationText = computed(() =>
  current.value ? formatDuration(current.value.durationSeconds) : '',
);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    podcast.value = await podcastApi.getPodcast(podcastId);
    await reloadEpisodes();
    if (episodes.value.length) {
      current.value = episodes.value[0];
    }
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function startPlayback() {
  const element = audio.value;
  if (!element) {
    return;
  }
  playbackFailed.value = false;
  try {
    await element.play();
  } catch {
    // 起播失败与错误事件同形，都落到可手动重试的失败层；@playing 会明确清除
    playbackFailed.value = true;
  }
}

async function play(episode: PodcastEpisodeDto) {
  resumePosition = 0;
  playbackFailed.value = false;
  current.value = episode;
  await nextTick();
  void startPlayback();
  if (counted.has(episode.id)) {
    return;
  }
  counted.add(episode.id);
  // 计数失败不打断播放，拦截器的错误提示已经够用
  podcastApi.addEpisodePlay(episode.id).catch(() => undefined);
}

function onAudioError() {
  if (current.value?.audioUrl) {
    playbackFailed.value = true;
  }
}

function onAudioPlaying() {
  playbackFailed.value = false;
}

function onAudioLoadedMetadata() {
  const element = audio.value;
  if (!element || resumePosition <= 0) {
    return;
  }
  element.currentTime = resumePosition;
  resumePosition = 0;
}

/** 重试沿用当前播放位置：原生 audio 报错后 load() 会归零，必须等元数据回来再 seek */
function retryPlayback() {
  const element = audio.value;
  if (!element) {
    return;
  }
  resumePosition = Number.isFinite(element.currentTime) ? element.currentTime : 0;
  element.load();
  void startPlayback();
}

/** 后台期间媒体管线可能已经失败但没机会派发错误；回到前台时补一次状态判断 */
function onVisibilityChange() {
  if (document.visibilityState === 'visible' && audio.value?.error && current.value) {
    playbackFailed.value = true;
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
});

async function toggleSubscribe() {
  if (!podcast.value || subscribing.value || !requireLogin()) {
    return;
  }
  subscribing.value = true;
  try {
    const result = await podcastApi.toggleSubscribe(podcast.value.id);
    podcast.value.subscribed = result.active;
    podcast.value.subscribeCount = result.count;
    showToast(result.active ? '已订阅' : '已取消订阅');
  } finally {
    subscribing.value = false;
  }
}
</script>

<template>
  <div class="podcast-page">
    <van-nav-bar title="播客" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="error"
      :empty="false"
      empty-text="播客不存在"
      @retry="load"
    >
      <div v-if="podcast" class="podcast-body">
        <section class="podcast-head card">
          <van-image v-if="podcast.cover" class="podcast-cover" :src="podcast.cover" fit="cover" />
          <span v-else class="podcast-cover podcast-cover--empty">
            <van-icon name="music-o" />
          </span>
          <div class="podcast-info">
            <h1 class="podcast-title">{{ podcast.title }}</h1>
            <AuthorLine :user-id="podcast.authorId" :name="podcast.author" />
            <div class="podcast-stats">
              <span class="num">{{ podcast.episodeCount }} 期</span>
              <span class="num">{{ formatCount(podcast.subscribeCount) }} 订阅</span>
              <span v-if="podcast.updatedAt" class="num">更新于 {{ formatTime(podcast.updatedAt) }}</span>
            </div>
          </div>
        </section>

        <p v-if="podcast.description" class="podcast-desc card">{{ podcast.description }}</p>

        <div class="podcast-actions">
          <van-button
            block
            round
            :type="podcast.subscribed ? 'default' : 'primary'"
            :loading="subscribing"
            @click="toggleSubscribe"
          >
            {{ podcast.subscribed ? '已订阅' : '订阅专辑' }}
          </van-button>
          <div v-if="isAuthor" class="podcast-manage">
            <van-button size="small" round icon="edit" @click="router.push({ name: 'podcast-edit', params: { id: podcastId } })">
              编辑专辑
            </van-button>
            <van-button size="small" round icon="notes-o" @click="router.push({ name: 'podcast-episodes', params: { id: podcastId } })">
              单集管理
            </van-button>
          </div>
        </div>

        <section v-if="current" class="podcast-player card">
          <div class="podcast-playing-row">
            <van-icon name="volume-o" class="podcast-playing-icon" />
            <div class="podcast-playing-main">
              <p class="podcast-playing-title">{{ current.title }}</p>
              <p class="podcast-playing-sub">
                <span v-if="durationText !== '00:00'">{{ durationText }} · </span>正在播放
              </p>
            </div>
          </div>
          <audio
            ref="audio"
            class="podcast-audio"
            controls
            :src="current.audioUrl"
            @error="onAudioError"
            @playing="onAudioPlaying"
            @loadedmetadata="onAudioLoadedMetadata"
          />
          <div v-if="playbackFailed" class="podcast-audio-failed">
            <span>音频加载失败，请检查网络后重试</span>
            <button type="button" class="podcast-audio-retry" @click="retryPlayback">重新加载</button>
          </div>
        </section>

        <section class="podcast-episodes card">
          <div class="podcast-episodes-head">
            <span>单集</span>
            <span v-if="episodesLoaded" class="num">{{ episodeTotal }} 集</span>
          </div>
          <StateBlock
            :loading="!episodesLoaded && !episodesError"
            :error="episodesError && !episodes.length"
            :empty="episodesLoaded && !episodesError && episodes.length === 0"
            empty-text="还没有上架的单集"
            @retry="reloadEpisodes"
          >
            <van-list
              v-model:loading="episodesLoading"
              v-model:error="episodesError"
              :immediate-check="false"
              :finished="episodesFinished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="loadEpisodes"
            >
              <button
                v-for="(episode, index) in episodes"
                :key="episode.id"
                type="button"
                class="episode"
                :class="{ 'episode--on': current?.id === episode.id }"
                @click="play(episode)"
              >
                <span class="episode-index num">{{ index + 1 }}</span>
                <span class="episode-main">
                  <span class="episode-title">{{ episode.title }}</span>
                  <span v-if="episode.description" class="episode-desc">{{ episode.description }}</span>
                </span>
                <span class="episode-meta">
                  <span class="num">{{ formatDuration(episode.durationSeconds) }}</span>
                  <span class="num">{{ formatCount(episode.playCount) }} 播放</span>
                </span>
              </button>
            </van-list>
          </StateBlock>
        </section>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.podcast-page {
  min-height: 100%;
  padding: var(--h5-gap-md) 0 var(--h5-page-bottom);
  background: var(--h5-bg);
}

.podcast-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
  margin: 0 var(--h5-gap-lg);
}

.podcast-head {
  display: grid;
  grid-template-columns: 96px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.podcast-cover {
  display: block;
  width: 96px;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.podcast-cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 30px;
}

.podcast-info {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.podcast-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
}

.podcast-stats {
  display: flex;
  gap: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.podcast-desc {
  margin: 0;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 21px;
  white-space: pre-wrap;
}

.podcast-actions {
  padding: 0 var(--h5-gap-xs);
}

.podcast-actions > .van-button {
  height: 40px;
}

.podcast-manage {
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
}

.podcast-player {
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-lg);
}

.podcast-playing-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.podcast-playing-icon {
  color: var(--h5-primary);
  font-size: 20px;
}

.podcast-playing-main {
  min-width: 0;
}

.podcast-playing-title {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.podcast-playing-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

/* 播放控件用浏览器原生的，专辑页不承担自研播放器的成本 */
.podcast-audio {
  display: block;
  width: 100%;
  height: 40px;
  margin-top: var(--h5-gap-md);
}

.podcast-audio-failed {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-sm);
  margin-top: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-md);
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
  color: var(--h5-danger);
  font-size: 12px;
  line-height: 18px;
}

.podcast-audio-retry {
  flex: none;
  padding: 4px 12px;
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-card);
  color: var(--h5-primary);
  font-size: 12px;
}

.podcast-episodes {
  overflow: hidden;
  padding-bottom: var(--h5-gap-xs);
}

.podcast-episodes-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 15px;
  font-weight: 600;
}

.podcast-episodes-head .num {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.episode {
  display: grid;
  grid-template-columns: 24px 1fr auto;
  gap: var(--h5-gap-md);
  width: 100%;
  padding: var(--h5-gap-md);
  border: 0;
  border-top: 1px solid var(--h5-hairline);
  background: transparent;
  color: inherit;
  text-align: left;
}

.episode:active {
  background: var(--h5-fill);
}

.episode--on {
  background: var(--h5-primary-soft);
}

.episode-index {
  color: var(--h5-text-tertiary);
  font-size: 13px;
  line-height: 20px;
}

.episode--on .episode-index {
  color: var(--h5-primary);
}

.episode-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.episode-title {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.episode-desc {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.episode-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-end;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}
</style>
