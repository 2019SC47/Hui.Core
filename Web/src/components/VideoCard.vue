<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ChatLineRound, Star, VideoPlay } from '@element-plus/icons-vue';
import type { VideoItem } from '@/types/portal';
import type { VideoDto } from '@/types/video';
import { formatCount, formatDuration } from '@/utils/format';

const props = defineProps<{
  video: VideoDto | VideoItem;
}>();

const router = useRouter();
const coverFailed = ref(false);

const videoCover = computed(() => {
  return props.video.cover || '';
});

const videoTitle = computed(() => {
  return props.video.title || '无标题视频';
});

const videoDuration = computed(() => {
  if ('durationSeconds' in props.video && typeof props.video.durationSeconds === 'number') {
    return formatDuration(props.video.durationSeconds);
  }
  if ('duration' in props.video && props.video.duration) {
    return props.video.duration;
  }
  return '00:00';
});

const videoUp = computed(() => {
  if ('authorName' in props.video && props.video.authorName) {
    return props.video.authorName;
  }
  if ('up' in props.video && props.video.up) {
    return props.video.up;
  }
  return '创作者';
});

const videoPublishDate = computed(() => {
  if ('publishedAt' in props.video && props.video.publishedAt) {
    return props.video.publishedAt.slice(0, 10);
  }
  if ('publishDate' in props.video && props.video.publishDate) {
    return props.video.publishDate;
  }
  return '';
});

const videoAuthorId = computed(() => {
  if ('authorId' in props.video && props.video.authorId) {
    return props.video.authorId;
  }
  return '';
});

function openDetail() {
  router.push(`/video/${props.video.id}`);
}

function openAuthorSpace(e: Event) {
  e.stopPropagation();
  if (videoAuthorId.value) {
    router.push(`/space/${videoAuthorId.value}`);
  }
}
</script>

<template>
  <div
    class="video-card"
    role="button"
    tabindex="0"
    @click="openDetail"
    @keydown.enter="openDetail"
  >
    <div
      class="cover"
      :style="coverFailed || !videoCover ? { background: 'linear-gradient(135deg, var(--el-color-primary-light-7), var(--el-color-primary-light-3))' } : undefined"
    >
      <img
        v-if="!coverFailed && videoCover"
        :src="videoCover"
        :alt="videoTitle"
        loading="lazy"
        @error="coverFailed = true"
      />
      <div v-else class="cover-placeholder">
        <span>🎬</span>
      </div>
      <div class="cover-stats">
        <span class="stat">
          <el-icon :size="13"><VideoPlay /></el-icon>
          {{ formatCount(props.video.playCount) }}
        </span>
        <span class="stat">
          <el-icon :size="13"><ChatLineRound /></el-icon>
          {{ formatCount(props.video.danmakuCount) }}
        </span>
      </div>
      <span class="duration">{{ videoDuration }}</span>
    </div>
    <p class="title ellipsis-2" :title="videoTitle">{{ videoTitle }}</p>
    <div class="meta">
      <button
        v-if="videoAuthorId"
        type="button"
        class="up-btn ellipsis-1"
        :title="videoUp"
        @click="openAuthorSpace"
      >
        {{ videoUp }}
      </button>
      <span v-else class="up ellipsis-1" :title="videoUp">{{ videoUp }}</span>
      <span v-if="videoPublishDate" class="pub-date">· {{ videoPublishDate }}</span>
      <span class="likes">
        <el-icon :size="12"><Star /></el-icon>
        {{ formatCount(props.video.likeCount) }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.video-card {
  cursor: pointer;
  min-width: 0;
  border-radius: 6px;
  outline: none;
}

.video-card:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 3px;
}

.up-btn {
  background: transparent;
  border: none;
  padding: 0;
  margin: 0;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  max-width: 140px;
  text-align: left;
  transition: color 0.15s ease;
}

.up-btn:hover {
  color: var(--el-color-primary);
}

.cover {
  position: relative;
  aspect-ratio: 16 / 10;
  border-radius: 6px;
  overflow: hidden;
  background: var(--el-fill-color);
}

.cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s ease;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
}

.video-card:hover .cover img {
  transform: scale(1.05);
}

.cover-stats {
  position: absolute;
  left: 0;
  right: 48px;
  bottom: 0;
  display: flex;
  gap: 10px;
  padding: 18px 8px 5px;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.6));
  color: #fff;
  font-size: 11px;
}

.stat {
  display: flex;
  align-items: center;
  gap: 3px;
}

.duration {
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 2px 6px;
  border-radius: 6px 0 6px 0;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  font-size: 11px;
}

.title {
  margin: 8px 0 4px;
  font-size: 13px;
  line-height: 18px;
  color: var(--el-text-color-primary);
  transition: color 0.2s ease;
}

.video-card:hover .title {
  color: var(--el-color-primary);
}

.meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.up {
  flex: 1;
  min-width: 0;
}

.likes {
  display: flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
}
</style>
