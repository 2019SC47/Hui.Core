<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';

import * as podcastApi from '@/api/modules/podcast';
import PodcastCard from '@/components/PodcastCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { PodcastDto } from '@/types/podcast';
import { podcastStatusText } from '@/utils/podcastAdmin';

const router = useRouter();
const goBack = useNavBack();

/**
 * 作者维度列表：Core 的 GET /podcasts 固定只出已发布，创作端改用 /podcasts/mine，
 * 草稿同样在列，status 是数据库真实值，分页由服务端给。
 */
const {
  items,
  loading,
  refreshing,
  finished,
  error,
  loaded,
  load,
  reload,
  refresh,
} = usePagedList<PodcastDto>((pageIndex, pageSize) => podcastApi.getMyPodcasts({ pageIndex, pageSize }));

onMounted(() => {
  void load();
});

function editPodcast(podcast: PodcastDto) {
  void router.push({ name: 'podcast-edit', params: { id: podcast.id } });
}

function manageEpisodes(podcast: PodcastDto) {
  void router.push({ name: 'podcast-episodes', params: { id: podcast.id } });
}
</script>

<template>
  <div class="mine-page">
    <van-nav-bar title="我的播客" left-arrow fixed placeholder @click-left="goBack" />

    <div class="mine-body">
      <p class="mine-tip">
        这里是你创建的全部专辑，包含草稿；只有已发布的专辑才会出现在全站播客里被别人搜到。
      </p>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="loading && !loaded"
          :error="error && !loaded"
          :empty="loaded && !error && !items.length"
          empty-text="还没有创建播客"
          @retry="reload"
        >
          <div class="mine-list card">
            <van-list
              v-model:loading="loading"
              v-model:error="error"
              :immediate-check="false"
              :finished="finished"
              error-text="加载失败，点击重试"
              finished-text="没有更多了"
              @load="load"
            >
              <div v-for="podcast in items" :key="podcast.id" class="mine-row">
                <PodcastCard :podcast="podcast" />
                <div class="mine-actions">
                  <span v-if="podcast.status !== 1" class="badge badge--state-warn">
                    {{ podcastStatusText(podcast.status) }}
                  </span>
                  <van-button size="small" round icon="edit" @click="editPodcast(podcast)">编辑</van-button>
                  <van-button size="small" round icon="music-o" @click="manageEpisodes(podcast)">
                    单集 {{ podcast.episodeCount }}
                  </van-button>
                </div>
              </div>
            </van-list>
          </div>
        </StateBlock>
      </van-pull-refresh>

      <!-- 空列表时也要能新建，入口不放进 StateBlock 的插槽里 -->
      <div class="mine-cta">
        <van-button round type="primary" block icon="plus" @click="router.push({ name: 'podcast-new' })">
          新建专辑
        </van-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mine-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.mine-body {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

/* 数据源边界必须写在页面上：Core 没有作者维度的专辑列表，草稿确实列不出来 */
.mine-tip {
  margin: 0 0 var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.mine-list {
  overflow: hidden;
}

.mine-row {
  border-bottom: 1px solid var(--h5-hairline);
}

.mine-row:last-child {
  border-bottom: 0;
}

.mine-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--h5-gap-sm);
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
}

.mine-hint {
  padding: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  text-align: center;
}

.mine-cta {
  margin-top: var(--h5-gap-md);
}
</style>
