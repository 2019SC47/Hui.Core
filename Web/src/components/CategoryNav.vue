<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { ArrowDown, Calendar, ChatDotRound, Headset, Notebook, Reading, TrendCharts, VideoCameraFilled } from '@element-plus/icons-vue';
import type { Category, ChannelEntry } from '@/types/portal';

import { channelEntries, zoneCategories } from '@/mock/portal';

const router = useRouter();

const props = defineProps<{
  categories: Category[];
  modelValue: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const expanded = ref(false);

const visibleZones = computed(() => (expanded.value ? props.categories.filter((item) => item.id !== 'rec') : zoneCategories));

const entryIconMap: Record<string, unknown> = {
  column: Notebook,
  live: VideoCameraFilled,
  activity: Calendar,
  class: Reading,
  community: ChatDotRound,
  podcast: Headset,
  songrank: TrendCharts,
};

const entryColorMap: Record<string, string> = {
  column: '#00a1d6',
  live: '#fb7299',
  activity: '#f5a623',
  class: '#23c5a0',
  community: '#a06df2',
  podcast: '#23c5a0',
  songrank: '#ff6b81',
};

function select(id: string) {
  emit('update:modelValue', id);
}

function toggleMore() {
  expanded.value = !expanded.value;
}

function goHot() {
  select('hot');
}

function handleEntry(entry: ChannelEntry) {
  if (entry.id === 'community') {
    router.push('/forum');
    return;
  }
  if (entry.id === 'column') {
    router.push('/blog');
    return;
  }
  if (entry.id === 'podcast') {
    router.push('/podcast');
    return;
  }
  ElMessage.info(`「${entry.name}」为演示入口`);
}

function handleDemo(name: string) {
  ElMessage.info(`「${name}」为演示入口`);
}
</script>

<template>
  <div class="zone-nav">
    <div class="quick-col">
      <button type="button" class="round-icon" @click="handleDemo('推荐')">
        <svg viewBox="0 0 24 24" width="18" height="18">
          <circle cx="12" cy="12" r="10" fill="#fff" opacity="0.25" />
          <polygon points="10,8 10,16 17,12" fill="#fff" />
        </svg>
      </button>
      <a href="javascript:;" class="quick-link" @click="handleDemo('动态')">动态</a>
      <a href="javascript:;" class="quick-link" @click="goHot">热门</a>
    </div>

    <div class="zone-blocks">
      <button
        v-for="zone in visibleZones"
        :key="zone.id"
        type="button"
        class="zone-block"
        :class="{ active: zone.id === modelValue }"
        @click="select(zone.id)"
      >
        {{ zone.name }}
      </button>
      <button type="button" class="zone-block more" @click="toggleMore">
        <span>{{ expanded ? '收起' : '更多' }}</span>
        <el-icon :size="12" :class="{ flip: expanded }"><ArrowDown /></el-icon>
      </button>
    </div>

    <div class="entry-grid">
      <button
        v-for="entry in channelEntries"
        :key="entry.id"
        type="button"
        class="entry-item"
        @click="handleEntry(entry)"
      >
        <el-icon :size="16" :color="entryColorMap[entry.id] ?? 'var(--el-color-primary)'">
          <component :is="entryIconMap[entry.id]" />
        </el-icon>
        <span>{{ entry.name }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.zone-nav {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.quick-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding-top: 2px;
}

.round-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: none;
  border-radius: 50%;
  background: linear-gradient(135deg, #ff5c7a, #f6416c);
  cursor: pointer;
  transition: transform 0.2s ease;
}

.round-icon:hover {
  transform: scale(1.08);
}

.quick-link {
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 18px;
}

.quick-link:hover {
  color: var(--el-color-primary);
}

.zone-blocks {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 12px;
  flex: 1;
  min-width: 0;
}

.zone-block {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  font-size: 13px;
  color: var(--el-text-color-primary);
  cursor: pointer;
  white-space: nowrap;
  transition:
    color 0.2s ease,
    background 0.2s ease;
}

.zone-block:hover {
  color: var(--el-color-primary);
}

.zone-block.active {
  background: var(--el-color-primary);
  color: #fff;
}

.zone-block.more {
  color: var(--el-text-color-regular);
}

.more .el-icon {
  transition: transform 0.2s ease;
}

.more .el-icon.flip {
  transform: rotate(180deg);
}

.entry-grid {
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 12px 22px;
  flex-shrink: 0;
  padding-top: 4px;
}

.entry-item {
  display: flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-text-color-regular);
  cursor: pointer;
  white-space: nowrap;
}

.entry-item:hover {
  color: var(--el-color-primary);
}

.zone-nav {
  display: flex;
  align-items: flex-start;
  gap: 20px;
  width: 100%;
  box-sizing: border-box;
}

@media (max-width: 1300px) {
  .entry-grid {
    grid-template-columns: repeat(2, auto);
    gap: 8px 14px;
  }
}

@media (max-width: 1050px) {
  .entry-grid {
    display: none;
  }
}
</style>
