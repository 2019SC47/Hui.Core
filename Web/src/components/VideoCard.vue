<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { ChatLineRound, Star, VideoPlay } from '@element-plus/icons-vue';
import type { VideoItem } from '@/types/portal';

const props = defineProps<{
  video: VideoItem;
}>();

const router = useRouter();
const coverFailed = ref(false);

function openDetail() {
  router.push(`/video/${props.video.id}`);
}

function formatCount(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)}万`;
  }
  return String(value);
}
</script>

<template>
  <div class="video-card" @click="openDetail">
    <div
      class="cover"
      :style="coverFailed ? { background: 'linear-gradient(135deg, var(--el-color-primary-light-7), var(--el-color-primary-light-3))' } : undefined"
    >
      <img
        v-if="!coverFailed"
        :src="props.video.cover"
        :alt="props.video.title"
        loading="lazy"
        @error="coverFailed = true"
      />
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
      <span class="duration">{{ props.video.duration }}</span>
    </div>
    <p class="title ellipsis-2" :title="props.video.title">{{ props.video.title }}</p>
    <div class="meta">
      <span class="up ellipsis-1">{{ props.video.up }} · {{ props.video.publishDate }}</span>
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

.video-card:hover .cover img {
  transform: scale(1.05);
}

.cover-stats {
  position: absolute;
  left: 0;
  right: 40px;
  bottom: 0;
  display: flex;
  gap: 10px;
  padding: 18px 8px 5px;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.55));
  color: #fff;
  font-size: 12px;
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
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-size: 12px;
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
