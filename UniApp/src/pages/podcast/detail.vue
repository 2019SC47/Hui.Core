<template>
  <view class="page">
    <state-block :state="state" :error-text="errorText" empty-text="播客不存在" @retry="loadAll">
      <view v-if="podcast" class="body">
        <view class="head">
          <image
            v-if="podcast.cover"
            class="head__cover"
            :src="toFileUrl(podcast.cover)"
            mode="aspectFill"
          />
          <view v-else class="head__cover head__cover--empty">
            <view class="hui-icon is-lg head__mark hui-icon--audio" />
          </view>
          <view class="head__info">
            <text class="head__title">{{ podcast.title }}</text>
            <text class="head__author">{{ podcast.author }}</text>
            <view class="head__stats">
              <text class="head__stat">{{ podcast.episodeCount }} 期</text>
              <text class="head__stat">{{ formatCount(podcast.subscribeCount) }} 订阅</text>
              <text v-if="podcast.updatedAt" class="head__stat">更新于 {{ formatTime(podcast.updatedAt) }}</text>
            </view>
          </view>
        </view>

        <text v-if="podcast.description" class="desc">{{ podcast.description }}</text>

        <view
          class="subscribe"
          :class="{ 'subscribe--on': podcast.subscribed }"
          hover-class="hui-press"
          @tap="onSubscribe"
        >
          {{ subscribing ? '处理中…' : podcast.subscribed ? '已订阅' : '订阅专辑' }}
        </view>

        <!-- 创作入口只认服务端内联的 authorId，拿不到登录 Id 或非本人一律不显示 -->
        <view v-if="canManage" class="manage">
          <view class="manage__item" hover-class="hui-press" @tap="toEpisodeManage">
            <view class="hui-icon is-xs manage__icon hui-icon--audio" />
            <text>单集管理</text>
          </view>
          <view class="manage__item" hover-class="hui-press" @tap="toAlbumEdit">
            <view class="hui-icon is-xs manage__icon hui-icon--edit" />
            <text>编辑专辑</text>
          </view>
        </view>

        <view v-if="current" class="player">
          <view class="player__btn" hover-class="hui-press" @tap="onBarToggle">
            <view
              class="hui-icon is-md player__icon"
              :class="playing ? 'hui-icon--pause player__icon--pause' : 'hui-icon--play player__icon--play'"
            />
          </view>
          <view class="player__main">
            <text class="player__title hui-ellipsis">{{ current.title }}</text>
            <text class="player__sub">{{ statusText }}</text>
          </view>
        </view>

        <view class="episodes">
          <view class="episodes__head">
            <text class="episodes__label">单集</text>
            <text class="episodes__count">{{ episodeTotalCount }} 集</text>
          </view>

          <view v-if="episodesState === 'empty'" class="episodes__empty">还没有上架的单集</view>
          <view
            v-else-if="episodesState === 'error'"
            class="episodes__empty"
            hover-class="hui-press"
            @tap="loadEpisodes(true).catch(() => undefined)"
          >
            {{ episodesErrorText }}，点击重试
          </view>
          <view v-else>
            <view
              v-for="(episode, index) in episodes"
              :key="episode.id"
              class="episode"
              :class="{ 'episode--on': current?.id === episode.id }"
              hover-class="hui-press"
              @tap="playEpisode(episode)"
            >
              <text class="episode__index">{{ index + 1 }}</text>
              <view class="episode__main">
                <text class="episode__title hui-ellipsis">{{ episode.title }}</text>
                <text v-if="episode.description" class="episode__desc hui-clamp-2">{{ episode.description }}</text>
              </view>
              <view class="episode__meta">
                <text v-if="episode.durationSeconds > 0" class="episode__stat">{{ formatDuration(episode.durationSeconds) }}</text>
                <text class="episode__stat">{{ formatCount(episode.playCount) }} 播放</text>
              </view>
            </view>
            <view v-if="episodesLoadingMore" class="episodes__hint">加载中…</view>
            <view v-else-if="episodesFinished && episodes.length" class="episodes__hint">没有更多了</view>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onHide, onLoad, onPullDownRefresh, onReachBottom, onUnload } from '@dcloudio/uni-app';
import {
  addEpisodePlay,
  getPodcast,
  listEpisodes,
  toggleSubscribe,
  type PodcastDetail,
  type PodcastEpisode,
} from '@/api/podcast';
import { ApiError } from '@/api/types';
import { usePagedList, type ListState } from '@/composables/use-paged-list';
import { usePodcastAudio } from '@/composables/use-podcast-audio';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatCount, formatDuration, formatTime, toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { applySubscribeResult, shouldCountPlay } from '@/utils/podcast';
import { showToast, toastError } from '@/utils/ui';

const podcastId = ref('');
const podcast = ref<PodcastDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const subscribing = ref(false);
const current = ref<PodcastEpisode | null>(null);
/** 同一页里一集只计一次播放，拖动进度条重播不该刷计数。 */
const counted = new Set<string>();
/** 本页是否真正起播过，决定播放条按钮显示「播放」还是「暂停」。 */
const touched = ref(false);

const {
  playing,
  failed,
  errorText: playbackError,
  progressText,
  playTrack,
  toggle,
  pause,
  destroy,
  retry,
} = usePodcastAudio();

const {
  items: episodes,
  state: episodesState,
  errorText: episodesErrorText,
  loadingMore: episodesLoadingMore,
  finished: episodesFinished,
  totalCount: episodeTotalCount,
  load: loadEpisodes,
  loadMore: loadMoreEpisodes,
} = usePagedList<PodcastEpisode>((pageIndex, pageSize) =>
  listEpisodes(podcastId.value, pageIndex, pageSize)
);

const durationText = computed(() => {
  if (!current.value) {
    return '';
  }

  return current.value.durationSeconds > 0 ? formatDuration(current.value.durationSeconds) : '';
});

const statusText = computed(() => {
  if (failed.value) {
    return `${playbackError.value || '播放失败'}，点左侧按钮重试`;
  }

  const time = progressText.value || durationText.value;
  const status = playing.value ? '正在播放' : touched.value ? '已暂停' : '待播放';

  return time ? `${time} · ${status}` : status;
});

/** 创作入口的判定只用服务端内联 authorId；专辑与单集的状态 DTO 都不回读，所以不带 status 参数。 */
const canManage = computed(() => {
  const userId = currentUserId();

  return Boolean(userId) && podcast.value?.authorId === userId;
});

function toEpisodeManage(): void {
  navigateTo(`/pages/podcast/episodes?id=${podcastId.value}`);
}

function toAlbumEdit(): void {
  navigateTo(`/pages/podcast/editor?id=${podcastId.value}`);
}

async function loadAll(): Promise<void> {
  if (!podcastId.value) {
    state.value = 'empty';
    return;
  }

  state.value = 'loading';
  try {
    podcast.value = await getPodcast(podcastId.value);
    await loadEpisodes(true).catch(() => undefined);
    if (episodes.value.length && !current.value) {
      current.value = episodes.value[0];
    }
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof ApiError && error.message ? error.message : '加载失败';
    state.value = error instanceof ApiError && error.status === 404 ? 'empty' : 'error';
  }
}

function playEpisode(episode: PodcastEpisode): void {
  current.value = episode;
  touched.value = true;
  playTrack({ url: episode.audioUrl, title: `${episode.title} - ${podcast.value?.title ?? '播客'}` });

  if (shouldCountPlay(counted, episode.id)) {
    // 计数失败不打断播放，请求层的提示已经够用。
    addEpisodePlay(episode.id).catch(() => undefined);
  }
}

/** 播放条按钮：失败先重拉同一地址，首次按下装载当前集，之后才是暂停 / 继续。 */
function onBarToggle(): void {
  if (!current.value) {
    return;
  }

  if (failed.value) {
    touched.value = true;
    retry();
    return;
  }

  if (!touched.value) {
    playEpisode(current.value);
    return;
  }

  toggle();
}

async function onSubscribe(): Promise<void> {
  if (!podcast.value || subscribing.value || !requireLogin()) {
    return;
  }

  subscribing.value = true;
  try {
    const result = await toggleSubscribe(podcast.value.id);
    applySubscribeResult(podcast.value, result);
    showToast(result.active ? '已订阅' : '已取消订阅');
  } catch (error) {
    toastError(error);
  } finally {
    subscribing.value = false;
  }
}

onLoad((query) => {
  podcastId.value = query?.id ?? '';
  void loadAll();
});

onPullDownRefresh(async () => {
  await loadAll();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMoreEpisodes().catch(toastError);
});

/** 离开页面必须收口播放器，避免小程序 / App 后台继续出声。 */
onHide(() => {
  if (playing.value) {
    pause();
  }
});

onUnload(() => {
  destroy();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: $hui-spacing-md 0 $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.body {
  margin: 0 $hui-gap-page-x;
}

.head {
  display: flex;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__cover {
    flex-shrink: 0;
    width: 192rpx;
    height: 192rpx;
    overflow: hidden;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-lg;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__mark {
    width: 64rpx;
    height: 64rpx;
    opacity: 0.55;
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: $hui-spacing-md;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__author {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    margin-top: auto;
    padding-top: $hui-spacing-xs;
  }

  &__stat {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}

.desc {
  display: block;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  font-size: $hui-font-size-sm;
  line-height: $hui-line-height-base;
  color: $hui-text-color-secondary;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.subscribe {
  display: flex;
  align-items: center;
  justify-content: center;
  height: $hui-tap-height;
  margin-top: $hui-spacing-sm;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-pill;

  /* 已订阅降级为描边态，主按钮只保留「未订阅 → 订阅」这一个主动作 */
  &--on {
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: $hui-hairline;
  }
}

/* 作者本人的创作入口：次级描边按钮，不与订阅主按钮抢层级 */
.manage {
  display: flex;
  margin-top: $hui-spacing-sm;

  &__item {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-right: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;
  }

  &__icon {
    margin-right: $hui-spacing-xs;
  }
}

.player {
  display: flex;
  align-items: center;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__btn {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin-left: -$hui-spacing-xs;
    background: $hui-color-primary-light;
    border-radius: 50%;
  }

  &__icon {
    width: 36rpx;
    height: 36rpx;
  }

  /* data-URI 颜色在构建期写死，主色状态要在本页用同源的 hui-icon-url 覆写全局灰版 */
  &__icon--play {
    background-image: hui-icon-url('play', '%23fb7299', 'fill');
  }

  &__icon--pause {
    background-image: hui-icon-url('pause', '%23fb7299');
  }

  &__main {
    flex: 1;
    min-width: 0;
    margin-left: $hui-spacing-base;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__sub {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}

.episodes {
  margin-top: $hui-spacing-sm;
  overflow: hidden;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: $hui-spacing-md $hui-spacing-md $hui-spacing-sm;
  }

  &__label {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__empty {
    padding: $hui-spacing-lg $hui-spacing-md $hui-spacing-xl;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.episode {
  display: flex;
  padding: $hui-spacing-md;
  border-top: $hui-hairline;

  &--on {
    background: $hui-color-primary-light;
  }

  &__index {
    flex-shrink: 0;
    width: 40rpx;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-placeholder;
  }

  &--on &__index {
    color: $hui-color-primary-text;
  }

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  &__title {
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__desc {
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-tight;
    color: $hui-text-color-placeholder;
  }

  &__meta {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    align-items: flex-end;
    margin-left: $hui-spacing-sm;
  }

  &__stat {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}
</style>
