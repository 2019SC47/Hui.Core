<template>
  <view class="manage">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="播客不存在"
      empty-hint="回播客列表确认这张专辑还在，再从「我的播客」进来"
      @retry="loadAlbum"
    >
      <view v-if="album" class="body">
        <view class="head">
          <image v-if="album.cover" class="head__cover" :src="toFileUrl(album.cover)" mode="aspectFill" />
          <view v-else class="head__cover head__cover--empty">
            <view class="hui-icon is-lg head__mark hui-icon--audio" />
          </view>
          <view class="head__info">
            <text class="head__title hui-ellipsis">{{ album.title }}</text>
            <view class="head__stats">
              <text v-if="album.status !== 1" class="podcast-badge">{{ podcastStatusText(album.status) }}</text>
              <text class="head__stat">{{ album.episodeCount }} 期</text>
              <text class="head__stat">{{ formatCount(album.subscribeCount) }} 订阅</text>
            </view>
          </view>
        </view>

        <view class="head__actions">
          <view class="head__action" hover-class="hui-press" @tap="editAlbum">
            <view class="hui-icon is-xs head__action-icon hui-icon--edit" />
            <text>编辑专辑</text>
          </view>
          <view class="head__action" hover-class="hui-press" @tap="openAlbum">
            <view class="hui-icon is-xs head__action-icon hui-icon--view" />
            <text>查看公开页</text>
          </view>
        </view>

        <view class="list">
          <view class="list__head">
            <text class="list__label">单集</text>
            <text class="list__count">{{ totalCount }} 集</text>
          </view>

          <view v-if="episodesState === 'empty'" class="list__empty">这张专辑还没有单集，点右下角添加第一集</view>
          <view
            v-else-if="episodesState === 'error'"
            class="list__empty"
            hover-class="hui-press"
            @tap="loadEpisodes(true).catch(() => undefined)"
          >
            {{ episodesErrorText }}，点击重试
          </view>
          <view v-else>
            <view v-for="episode in episodes" :key="episode.id" class="episode">
              <view class="episode__main" hover-class="hui-press" @tap="editEpisode(episode)">
                <text class="episode__title hui-ellipsis">{{ episode.title }}</text>
                <view class="episode__meta">
                  <text v-if="episode.status !== 1" class="podcast-badge">{{ podcastStatusText(episode.status) }}</text>
                  <text class="episode__stat">{{ episode.durationSeconds ? formatDuration(episode.durationSeconds) : '时长未填' }}</text>
                  <text class="episode__stat">排序 {{ episode.sort }}</text>
                  <text class="episode__stat">{{ formatCount(episode.playCount) }} 播放</text>
                  <text v-if="episode.publishDate" class="episode__stat">{{ formatTime(episode.publishDate) }}</text>
                </view>
              </view>
              <view class="episode__actions">
                <view class="episode__action" hover-class="hui-press" @tap="editEpisode(episode)">编辑</view>
                <view class="episode__action episode__action--danger" hover-class="hui-press" @tap="removeEpisode(episode)">
                  删除
                </view>
              </view>
            </view>
            <view v-if="loadingMore" class="list__hint">加载中…</view>
            <view v-else-if="finished && episodes.length" class="list__hint">没有更多了</view>
          </view>
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="addEpisode">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import {
  deletePodcastEpisode,
  getPodcast,
  listEpisodes,
  type PodcastDetail,
  type PodcastEpisode,
} from '@/api/podcast';
import { ApiError } from '@/api/types';
import { usePagedList, type ListState } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatCount, formatDuration, formatTime, toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { podcastStatusText } from '@/utils/podcast-admin';
import { showConfirm, toastError, showToast } from '@/utils/ui';

const podcastId = ref('');
const album = ref<PodcastDetail | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');

const {
  items: episodes,
  state: episodesState,
  errorText: episodesErrorText,
  loadingMore,
  finished,
  totalCount,
  load: loadEpisodes,
  loadMore,
  replaceItems,
} = usePagedList<PodcastEpisode>((pageIndex, pageSize) => listEpisodes(podcastId.value, pageIndex, pageSize));

async function loadAlbum(): Promise<void> {
  if (!podcastId.value) {
    state.value = 'empty';
    return;
  }

  state.value = 'loading';
  try {
    album.value = await getPodcast(podcastId.value);
    state.value = 'ready';
  } catch (error) {
    errorText.value = error instanceof ApiError && error.message ? error.message : '加载失败';
    state.value = error instanceof ApiError && error.status === 404 ? 'empty' : 'error';
  }
}

async function reloadAll(): Promise<void> {
  await loadAlbum();
  await loadEpisodes(true).catch(() => undefined);
}

function editAlbum(): void {
  navigateTo(`/pages/podcast/editor?id=${podcastId.value}`);
}

function openAlbum(): void {
  navigateTo(`/pages/podcast/detail?id=${podcastId.value}`);
}

function editEpisode(episode: PodcastEpisode): void {
  navigateTo(`/pages/podcast/episode-editor?id=${podcastId.value}&episodeId=${episode.id}`);
}

function addEpisode(): void {
  navigateTo(`/pages/podcast/episode-editor?id=${podcastId.value}`);
}

async function removeEpisode(episode: PodcastEpisode): Promise<void> {
  if (
    !(await showConfirm(
      `确定删除《${episode.title}》？这一集的音频与专辑的关联会一并解除。`,
      '删除单集'
    ))
  ) {
    return;
  }

  try {
    await deletePodcastEpisode(podcastId.value, episode.id);
    replaceItems(episodes.value.filter((item) => item.id !== episode.id));

    if (album.value) {
      album.value.episodeCount = Math.max(0, album.value.episodeCount - 1);
    }
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

onLoad((query) => {
  podcastId.value = query?.id ?? '';

  if (!requireLogin()) {
    return;
  }

  void reloadAll();
});

/** 新增或编辑单集回来要看到最新一期；期数由服务端在保存时累加，这里整页重拉。 */
let firstShow = true;

onShow(() => {
  if (firstShow) {
    firstShow = false;
    return;
  }

  if (currentUserId() && podcastId.value) {
    void reloadAll();
  }
});

onPullDownRefresh(async () => {
  await reloadAll();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.manage {
  min-height: 100vh;
  padding: $hui-spacing-md 0 200rpx;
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
    width: 144rpx;
    height: 144rpx;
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
    width: 52rpx;
    height: 52rpx;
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

  &__actions {
    display: flex;
    margin-top: $hui-spacing-sm;
  }

  &__action {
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

  &__action-icon {
    margin-right: $hui-spacing-xs;
  }
}

.list {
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
  flex-direction: column;
  padding: $hui-spacing-md $hui-spacing-md $hui-spacing-sm;
  border-top: $hui-hairline;

  &__main {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  &__title {
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-xs;
  }

  &__stat {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__actions {
    display: flex;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
  }

  &__action {
    display: flex;
    align-items: center;
    height: 64rpx;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;

    &--danger {
      color: $hui-color-danger;
    }
  }
}

/* 非已发布的专辑/单集：草稿只有自己可见，Hidden 是管理端下线，都要在行上明说 */
.podcast-badge {
  flex: none;
  margin-right: $hui-spacing-sm;
  padding: 0 $hui-spacing-sm;
  font-size: $hui-font-size-xs;
  line-height: 36rpx;
  color: $hui-color-warning;
  background: $hui-color-warning-light;
  border-radius: $hui-radius-pill;
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(80rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;
}
</style>
