<script setup lang="ts">
import { ElMessage } from 'element-plus';
import {
  Calendar,
  ChatDotRound,
  Notebook,
  Reading,
  TrendCharts,
  VideoCameraFilled,
} from '@element-plus/icons-vue';
import type { ChannelEntry } from '@/types/portal';

defineProps<{
  entries: ChannelEntry[];
}>();

const iconMap: Record<string, unknown> = {
  column: Notebook,
  live: VideoCameraFilled,
  activity: Calendar,
  class: Reading,
  community: ChatDotRound,
  songrank: TrendCharts,
};

const colorMap: Record<string, string> = {
  column: '#00a1d6',
  live: '#fb7299',
  activity: '#f5a623',
  class: '#23c5a0',
  community: '#a06df2',
  songrank: '#ff6b81',
};

function handleClick(name: string) {
  ElMessage.info(`「${name}」为演示入口`);
}
</script>

<template>
  <div class="channel-grid">
    <button
      v-for="entry in entries"
      :key="entry.id"
      type="button"
      class="channel-item"
      @click="handleClick(entry.name)"
    >
      <el-icon :size="22" :color="colorMap[entry.id] ?? 'var(--el-color-primary)'">
        <component :is="iconMap[entry.id]" />
      </el-icon>
      <span>{{ entry.name }}</span>
    </button>
  </div>
</template>

<style scoped>
.channel-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 8px 0;
  background: #fff;
  border-radius: 8px;
}

.channel-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  border-radius: 8px;
}

.channel-item:hover {
  background: var(--el-fill-color-light);
  color: var(--el-color-primary);
}
</style>
