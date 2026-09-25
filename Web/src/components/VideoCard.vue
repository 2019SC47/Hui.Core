<script setup lang="ts">
import { ref } from 'vue';
import { ChatDotRound, User, VideoPlay } from '@element-plus/icons-vue';
import type { VideoItem } from '@/types/portal';

const props = defineProps<{
  video: VideoItem;
}>();

const coverFailed = ref(false);

function formatCount(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)}万`;
  }
  return String(value);
}
</script>

<template>
  <div class="video-card">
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
      <span class="duration">{{ props.video.duration }}</span>
    </div>
    <div class="info">
      <p class="title ellipsis-2" :title="props.video.title">{{ props.video.title }}</p>
      <div class="up ellipsis-1">
        <el-icon><User /></el-icon>
        <span>{{ props.video.up }}</span>
      </div>
      <div class="stats">
        <span>
          <el-icon><VideoPlay /></el-icon>
          {{ formatCount(props.video.playCount) }}
        </span>
        <span>
          <el-icon><ChatDotRound /></el-icon>
          {{ formatCount(props.video.danmakuCount) }}
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.video-card {
  background: #fff;
  border-radius: 6px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.video-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
}

.cover {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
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

.duration {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 12px;
  line-height: 18px;
}

.info {
  padding: 10px 12px 12px;
}

.title {
  margin: 0 0 6px;
  font-size: 13px;
  line-height: 20px;
  height: 40px;
  color: var(--el-text-color-primary);
}

.up {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-bottom: 4px;
}

.stats {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.stats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
