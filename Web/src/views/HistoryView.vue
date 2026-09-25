<script setup lang="ts">
import { ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import { histories } from '@/mock/portal';
import type { HistoryItem } from '@/types/portal';

const list = ref<HistoryItem[]>(histories.map((h) => ({ ...h })));

function clearAll() {
  ElMessageBox.confirm('清空后不可恢复，确定清空全部历史记录吗？', '提示', {
    confirmButtonText: '清空',
    cancelButtonText: '取消',
    type: 'warning',
  })
    .then(() => {
      list.value = [];
      ElMessage.success('已清空历史记录');
    })
    .catch(() => {});
}
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">历史记录</h1>
      <button
        v-if="list.length"
        type="button"
        class="clear-btn"
        @click="clearAll"
      >
        <el-icon :size="14"><Delete /></el-icon>
        <span>清空</span>
      </button>
    </div>

    <div v-if="list.length" class="history-list">
      <div v-for="item in list" :key="item.id" class="history-row">
        <img class="row-cover" :src="item.cover" :alt="item.title" />
        <div class="row-main">
          <div class="row-title">{{ item.title }}</div>
          <div class="row-up">UP：{{ item.up }}</div>
          <div class="progress-wrap">
            <div class="progress-track">
              <div class="progress-bar" :style="{ width: `${item.progress}%` }" />
            </div>
            <span class="progress-text">{{ item.progress >= 100 ? '看完' : `看到 ${item.progress}%` }}</span>
          </div>
        </div>
        <span class="row-time">{{ item.watchedAt }}</span>
      </div>
    </div>
    <div v-else class="history-empty">暂无观看记录</div>
  </PageContainer>
</template>

<style scoped>
.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  color: var(--text-primary);
}

.clear-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 16px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: transparent;
  font-size: 13px;
  color: var(--text-regular);
  cursor: pointer;
}

.clear-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.history-list {
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.history-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
}

.history-row + .history-row {
  border-top: 1px solid var(--el-border-color-lighter);
}

.row-cover {
  width: 168px;
  height: 104px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
  cursor: pointer;
}

.row-main {
  flex: 1;
  min-width: 0;
}

.row-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.row-title:hover {
  color: var(--el-color-primary);
}

.row-up {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.progress-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.progress-track {
  width: 180px;
  height: 4px;
  border-radius: 2px;
  background: var(--el-fill-color-dark);
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  border-radius: 2px;
  background: var(--el-color-primary);
}

.progress-text {
  font-size: 12px;
  color: var(--text-secondary);
}

.row-time {
  align-self: flex-start;
  font-size: 12px;
  color: var(--text-secondary);
  flex-shrink: 0;
}

.history-empty {
  padding: 80px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

@media (max-width: 640px) {
  .row-cover {
    width: 120px;
    height: 76px;
  }
}
</style>
