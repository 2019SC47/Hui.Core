<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  ChatDotRound,
  Compass,
  Document,
  EditPen,
  Film,
  FolderOpened,
  Headset,
  Reading,
  Sunny,
  VideoCameraFilled,
} from '@element-plus/icons-vue';

const router = useRouter();

const props = withDefaults(
  defineProps<{
    modelValue: string;
  }>(),
  {
    modelValue: 'all',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

interface ChannelTab {
  id: string;
  name: string;
  icon: object;
  route?: string;
}

const channels: ChannelTab[] = [
  { id: 'all', name: '综合推荐', icon: Compass },
  { id: 'video', name: '视频', icon: VideoCameraFilled, route: '/video' },
  { id: 'blog', name: '专栏博客', icon: Document, route: '/blog' },
  { id: 'topic', name: '社区论坛', icon: Reading, route: '/forum' },
  { id: 'post', name: '动态', icon: Sunny, route: '/dynamic' },
  { id: 'podcast', name: '播客音频', icon: Headset, route: '/podcast' },
];

const quickActions = [
  { name: '写博客', icon: EditPen, to: '/blog/edit' },
  { name: '发动态', icon: ChatDotRound, to: '/dynamic' },
  { name: '我的网盘', icon: FolderOpened, to: '/disk' },
];

function selectTab(tab: ChannelTab) {
  emit('update:modelValue', tab.id);
}

function goAction(path: string) {
  router.push(path);
}
</script>

<template>
  <nav class="channel-nav">
    <div class="channel-tabs">
      <button
        v-for="tab in channels"
        :key="tab.id"
        type="button"
        class="channel-btn"
        :class="{ 'is-active': modelValue === tab.id }"
        @click="selectTab(tab)"
      >
        <el-icon :size="16"><component :is="tab.icon" /></el-icon>
        <span class="tab-label">{{ tab.name }}</span>
      </button>
    </div>

    <div class="channel-actions">
      <button
        v-for="action in quickActions"
        :key="action.name"
        type="button"
        class="action-btn"
        @click="goAction(action.to)"
      >
        <el-icon :size="15"><component :is="action.icon" /></el-icon>
        <span>{{ action.name }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.channel-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 20px;
  background: var(--bg-card);
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
  margin-bottom: 24px;
}

.channel-tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.channel-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.channel-btn:hover {
  color: #00aeec;
  background: var(--hover-mask);
}

.channel-btn.is-active {
  color: #ffffff;
  background: #00aeec;
  border-color: #00aeec;
}

.channel-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.action-btn:hover {
  color: #00aeec;
  border-color: #00aeec;
  background: rgba(0, 174, 236, 0.05);
}

@media (max-width: 900px) {
  .channel-nav {
    flex-direction: column;
    align-items: stretch;
  }
  .channel-actions {
    justify-content: flex-end;
  }
}
</style>
