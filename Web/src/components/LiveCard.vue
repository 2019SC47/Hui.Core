<script setup lang="ts">
import { computed, ref } from 'vue';
import { Refresh, VideoCameraFilled } from '@element-plus/icons-vue';
import type { LiveRoom } from '@/types/portal';

const props = defineProps<{
  rooms: LiveRoom[];
}>();

const pageSize = 2;
const offset = ref(0);

const visibleRooms = computed(() => {
  const list: LiveRoom[] = [];
  for (let i = 0; i < Math.min(pageSize, props.rooms.length); i++) {
    list.push(props.rooms[(offset.value + i) % props.rooms.length]);
  }
  return list;
});

function rotate() {
  if (props.rooms.length > 0) {
    offset.value = (offset.value + pageSize) % props.rooms.length;
  }
}

function formatViewers(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(1)}万人观看`;
  }
  return `${value}人观看`;
}
</script>

<template>
  <div class="live-card">
    <div class="panel-head">
      <span class="head-title">
        <el-icon :size="18" color="#fb7299"><VideoCameraFilled /></el-icon>
        直播推荐
      </span>
      <button type="button" class="refresh" @click="rotate">
        <el-icon :size="13"><Refresh /></el-icon>
        换一换
      </button>
    </div>
    <div class="live-items">
      <div v-for="room in visibleRooms" :key="room.id" class="live-item">
        <div class="cover">
          <img :src="room.cover" :alt="room.title" loading="lazy" />
          <span class="viewers"><i class="live-dot" />{{ formatViewers(room.viewers) }}</span>
        </div>
        <p class="title ellipsis-1" :title="room.title">{{ room.title }}</p>
        <p class="anchor ellipsis-1">{{ room.anchor }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.live-card {
  padding: 14px 16px;
  background: #fff;
  border-radius: 8px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.head-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.refresh {
  display: flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  cursor: pointer;
}

.refresh:hover {
  color: var(--el-color-primary);
}

.live-items {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.live-item {
  cursor: pointer;
  min-width: 0;
}

.cover {
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 6px;
  overflow: hidden;
  background: var(--el-fill-color);
}

.cover img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.viewers {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 14px 8px 4px;
  background: linear-gradient(180deg, transparent, rgba(0, 0, 0, 0.55));
  color: #fff;
  font-size: 12px;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f26d5f;
}

.title {
  margin: 6px 0 2px;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.live-item:hover .title {
  color: var(--el-color-primary);
}

.anchor {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
