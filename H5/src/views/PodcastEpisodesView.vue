<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as podcastApi from '@/api/modules/podcast';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { PodcastDetailDto, PodcastEpisodeDto } from '@/types/podcast';
import { formatCount, formatDuration, formatTime } from '@/utils/format';
import { podcastStatusText } from '@/utils/podcastAdmin';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();

const podcastId = String(route.params.id ?? '');

const album = ref<PodcastDetailDto | null>(null);
const albumLoading = ref(false);
const albumError = ref(false);

const {
  items: episodes,
  loading,
  finished,
  error,
  loaded,
  totalCount,
  load,
  reload,
} = usePagedList<PodcastEpisodeDto>((pageIndex, pageSize) =>
  podcastApi.getEpisodes(podcastId, pageIndex, pageSize),
);

async function loadAlbum() {
  if (!podcastId) {
    albumError.value = true;
    return;
  }
  albumLoading.value = true;
  albumError.value = false;
  try {
    album.value = await podcastApi.getPodcast(podcastId);
  } catch {
    // 404（专辑不存在）与其它失败都走错误态；草稿只有作者本人读得回来，能进来就说明有权限
    album.value = null;
    albumError.value = true;
  } finally {
    albumLoading.value = false;
  }
}

async function reloadAll() {
  await Promise.all([loadAlbum(), reload()]);
}

onMounted(() => {
  void reloadAll();
});

function editAlbum() {
  void router.push({ name: 'podcast-edit', params: { id: podcastId } });
}

function editEpisode(episode: PodcastEpisodeDto) {
  void router.push({ name: 'podcast-episode-edit', params: { id: podcastId, episodeId: episode.id } });
}

function addEpisode() {
  void router.push({ name: 'podcast-episode-new', params: { id: podcastId } });
}

async function removeEpisode(episode: PodcastEpisodeDto) {
  const ok = await showConfirmDialog({
    title: '删除单集',
    message: `确定删除《${episode.title}》？这一集的音频与专辑的关联会一并解除。`,
  }).catch(() => false);
  if (!ok) {
    return;
  }

  try {
    await podcastApi.deletePodcastEpisode(podcastId, episode.id);
    showToast('已删除');
    // 服务端会 EpisodeCount - 1 并解除 Storage 关系登记，期数与列表都以重拉为准，不本地拼数
    await reloadAll();
  } catch {
    // http 拦截器已弹服务端错误文案
  }
}
</script>

<template>
  <div class="eps-page">
    <van-nav-bar title="单集管理" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="albumLoading && !album"
      :error="albumError"
      :empty="!albumLoading && !albumError && !album"
      empty-text="播客不存在"
      @retry="reloadAll"
    >
      <div v-if="album" class="eps-body">
        <section class="eps-head card">
          <van-image v-if="album.cover" class="eps-cover" :src="album.cover" fit="cover" />
          <span v-else class="eps-cover eps-cover--empty">
            <van-icon name="music-o" />
          </span>
          <div class="eps-info">
            <h1 class="eps-title">{{ album.title }}</h1>
            <div class="eps-stats">
              <span v-if="album.status !== 1" class="badge badge--state-warn">
                {{ podcastStatusText(album.status) }}
              </span>
              <span class="num">{{ album.episodeCount }} 期</span>
              <span class="num">{{ formatCount(album.subscribeCount) }} 订阅</span>
            </div>
          </div>
        </section>

        <div class="eps-album-actions">
          <van-button size="small" round icon="edit" @click="editAlbum">编辑专辑</van-button>
          <van-button
            size="small"
            round
            icon="manager-o"
            @click="router.push({ name: 'podcast-detail', params: { id: podcastId } })"
          >
            查看公开页
          </van-button>
        </div>

        <section class="eps-list card">
          <div class="eps-list-head">
            <span>单集</span>
            <span v-if="loaded" class="num">{{ totalCount }} 集</span>
          </div>

          <StateBlock
            :loading="!loaded && !error"
            :error="error && !episodes.length"
            :empty="loaded && !error && episodes.length === 0"
            empty-text="这张专辑还没有单集，先添加第一集"
            @retry="reload"
          >
            <van-list
              v-model:loading="loading"
              v-model:error="error"
              :immediate-check="false"
              :finished="finished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="load"
            >
              <div v-for="episode in episodes" :key="episode.id" class="episode">
                <div class="episode-main" @click="editEpisode(episode)">
                  <p class="episode-title">{{ episode.title }}</p>
                  <div class="episode-meta">
                    <span v-if="episode.status !== 1" class="badge badge--state-warn">
                      {{ podcastStatusText(episode.status) }}
                    </span>
                    <span class="num">
                      {{ episode.durationSeconds ? formatDuration(episode.durationSeconds) : '时长未填' }}
                    </span>
                    <span class="num">排序 {{ episode.sort }}</span>
                    <span class="num">{{ formatCount(episode.playCount) }} 播放</span>
                    <span v-if="episode.publishDate" class="num">{{ formatTime(episode.publishDate) }}</span>
                  </div>
                </div>
                <div class="episode-actions">
                  <van-button size="mini" round @click="editEpisode(episode)">编辑</van-button>
                  <van-button size="mini" round color="var(--h5-danger)" @click="removeEpisode(episode)">
                    删除
                  </van-button>
                </div>
              </div>
            </van-list>
          </StateBlock>
        </section>

        <div class="eps-cta">
          <van-button round type="primary" block icon="plus" @click="addEpisode">添加单集</van-button>
        </div>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.eps-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.eps-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-md);
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.eps-head {
  display: grid;
  grid-template-columns: 80px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.eps-cover {
  display: block;
  width: 80px;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.eps-cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 26px;
}

.eps-info {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.eps-title {
  margin: 0;
  overflow: hidden;
  font-size: 16px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.eps-stats {
  display: flex;
  gap: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.eps-album-actions {
  display: flex;
  gap: var(--h5-gap-sm);
}

.eps-list {
  overflow: hidden;
  padding-bottom: var(--h5-gap-xs);
}

.eps-list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 15px;
  font-weight: 600;
}

.eps-list-head .num {
  color: var(--h5-text-tertiary);
  font-weight: 400;
  font-size: 12px;
}

.episode {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-top: 1px solid var(--h5-hairline);
}

.episode-main {
  flex: 1;
  min-width: 0;
}

.episode-title {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.episode-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--h5-gap-sm);
  margin-top: 2px;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.episode-actions {
  display: flex;
  flex: none;
  gap: var(--h5-gap-sm);
}

.eps-cta {
  margin-bottom: var(--h5-gap-md);
}
</style>
