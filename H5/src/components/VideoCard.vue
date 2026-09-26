<script setup lang="ts">
import { computed } from 'vue';

import type { VideoDto } from '@/types/video';
import { formatCount, formatDuration, formatTime } from '@/utils/format';
import AuthorLine from './AuthorLine.vue';

const props = withDefaults(
  defineProps<{ video: VideoDto; collectedAt?: string }>(),
  { collectedAt: '' },
);

/** 收藏页签传收藏时间，其余列表显示发布时间 */
const timeText = computed(() =>
  formatTime(props.collectedAt || props.video.publishedAt),
);
const durationText = computed(() => formatDuration(props.video.durationSeconds));
/** Core 的 status 只有作者本人能看到非 1，「我的视频」列表必须区分草稿与下架 */
const statusLabel = computed(() => {
  if (props.video.status === 0) {
    return '草稿';
  }
  return props.video.status === 2 ? '已下架' : '';
});
</script>

<template>
  <router-link class="video-item" :to="{ name: 'video-detail', params: { id: video.id } }">
    <div class="video-thumb">
      <van-image v-if="video.cover" class="video-cover" :src="video.cover" fit="cover" />
      <span v-else class="video-cover video-cover--empty">
        <i class="iconfont icon-shipin" />
      </span>
      <span v-if="durationText !== '00:00'" class="video-duration num">{{ durationText }}</span>
      <span v-if="statusLabel" class="chip chip--accent video-status">{{ statusLabel }}</span>
    </div>
    <div class="video-body">
      <h2 class="video-title">{{ video.title }}</h2>
      <div class="video-foot">
        <AuthorLine :user-id="video.authorId" :name="video.authorName" :avatar="video.authorAvatar" :link="false" />
        <span class="video-time">{{ timeText }}</span>
      </div>
      <div class="video-metrics">
        <span class="metric">
          <van-icon name="play" />
          <span class="num">{{ formatCount(video.playCount) }}</span>
        </span>
        <!-- 弹幕没有对应业务图标，用「数字 + 弹幕」文字更符合社区站的读法 -->
        <span class="num video-danmaku">{{ formatCount(video.danmakuCount) }} 弹幕</span>
        <span class="metric">
          <van-icon name="like-o" />
          <span class="num">{{ formatCount(video.likeCount) }}</span>
        </span>
      </div>
    </div>
  </router-link>
</template>

<style scoped>
.video-item {
  display: block;
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: inherit;
  text-decoration: none;
}

.video-item:active {
  background: var(--h5-fill);
}

.video-thumb {
  position: relative;
}

.video-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: var(--h5-fill);
}

.video-cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 28px;
}

/* 时长压在封面右下，社区站的固定读法 */
.video-duration {
  position: absolute;
  right: var(--h5-gap-sm);
  bottom: var(--h5-gap-sm);
  padding: 0 6px;
  border-radius: var(--h5-radius-chip);
  background: rgb(24 25 28 / 65%);
  color: var(--h5-on-cover);
  font-size: 12px;
  line-height: 18px;
}

.video-status {
  position: absolute;
  left: var(--h5-gap-sm);
  bottom: var(--h5-gap-sm);
}

.video-body {
  display: flex;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-gap-lg);
}

.video-title {
  margin: 0;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
}

.video-foot {
  display: flex;
  align-items: center;
  min-width: 0;
}

.video-foot :deep(.author-line) {
  flex: 1;
}

.video-time {
  flex: none;
  margin-left: var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.video-metrics {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-lg);
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.video-metrics .metric {
  color: inherit;
}

.video-danmaku {
  margin-right: auto;
}
</style>
