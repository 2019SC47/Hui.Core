<script setup lang="ts">
import type { VideoItem } from '@/types/portal';

import StateEmpty from './StateEmpty.vue';
import VideoCard from './VideoCard.vue';

defineProps<{
  videos: VideoItem[];
}>();
</script>

<template>
  <div v-if="videos.length" class="video-grid">
    <VideoCard v-for="video in videos" :key="video.id" :video="video" />
  </div>
  <StateEmpty v-else description="没有找到相关内容，换个关键词试试" />
</template>

<style scoped>
.video-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 24px 18px;
}

@media (max-width: 640px) {
  .video-grid {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 16px 12px;
  }
}
</style>
