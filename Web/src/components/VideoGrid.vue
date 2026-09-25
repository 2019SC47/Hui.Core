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
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px 16px;
}
</style>
