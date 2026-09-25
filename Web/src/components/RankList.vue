<script setup lang="ts">
import { Trophy } from '@element-plus/icons-vue';
import type { RankItem } from '@/types/portal';

defineProps<{
  items: RankItem[];
}>();

function formatHeat(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(0)}万`;
  }
  return String(value);
}
</script>

<template>
  <div class="rank-list">
    <div class="panel-head">
      <span class="head-title">
        <el-icon :size="18" color="#fb7299"><Trophy /></el-icon>
        排行榜
      </span>
      <button type="button" class="more">更多</button>
    </div>
    <ol class="rank-items">
      <li v-for="(item, i) in items" :key="item.id">
        <span class="no" :class="{ top: i < 3 }">{{ i + 1 }}</span>
        <span class="title ellipsis-1" :title="item.title">{{ item.title }}</span>
        <span class="heat">{{ formatHeat(item.heat) }}热度</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.rank-list {
  padding: 14px 16px;
  background: #fff;
  border-radius: 8px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.head-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.more {
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  cursor: pointer;
}

.more:hover {
  color: var(--el-color-primary);
}

.rank-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rank-items li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 4px;
  border-radius: 6px;
  cursor: pointer;
}

.rank-items li:hover {
  background: var(--el-fill-color-light);
}

.no {
  width: 16px;
  flex-shrink: 0;
  text-align: center;
  font-size: 14px;
  font-style: italic;
  font-weight: 700;
  color: var(--el-text-color-placeholder);
}

.no.top {
  color: #f26d5f;
}

.title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.rank-items li:hover .title {
  color: var(--el-color-primary);
}

.heat {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
