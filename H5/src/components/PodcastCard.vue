<script setup lang="ts">
import { computed } from 'vue';

import type { PodcastDto } from '@/types/podcast';
import { formatCount, formatTime } from '@/utils/format';

const props = defineProps<{ podcast: PodcastDto }>();

const timeText = computed(() =>
  props.podcast.updatedAt ? `更新于 ${formatTime(props.podcast.updatedAt)}` : '',
);
</script>

<template>
  <router-link class="pod-item" :to="{ name: 'podcast-detail', params: { id: podcast.id } }">
    <van-image v-if="podcast.cover" class="pod-cover" :src="podcast.cover" fit="cover" />
    <span v-else class="pod-cover pod-cover--empty">
      <van-icon name="music-o" />
    </span>
    <div class="pod-main">
      <div class="pod-title-row">
        <h2 class="pod-title">{{ podcast.title }}</h2>
        <span v-if="podcast.subscribed" class="chip pod-state">已订阅</span>
      </div>
      <p v-if="podcast.description" class="pod-desc">{{ podcast.description }}</p>
      <div class="pod-foot">
        <span class="pod-author">{{ podcast.author }}</span>
        <span class="num">{{ podcast.episodeCount }} 期</span>
        <span class="num">{{ formatCount(podcast.subscribeCount) }} 订阅</span>
        <span v-if="timeText" class="pod-time">{{ timeText }}</span>
      </div>
    </div>
  </router-link>
</template>

<style scoped>
/* 方封面在左、文字在右：专辑列表要能在手机上一次看到更多条目 */
.pod-item {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
  color: inherit;
  text-decoration: none;
}

.pod-item:active {
  background: var(--h5-fill);
}

.pod-cover {
  display: block;
  width: 88px;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}

.pod-cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 26px;
}

.pod-main {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-xs);
  min-width: 0;
}

.pod-title-row {
  display: flex;
  align-items: baseline;
  gap: var(--h5-gap-sm);
}

.pod-title {
  flex: 1;
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pod-state {
  flex: none;
  color: var(--h5-primary);
}

.pod-desc {
  margin: 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 19px;
}

.pod-foot {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.pod-author {
  max-width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pod-time {
  margin-left: auto;
}
</style>
