<script setup lang="ts">
import { computed, ref } from 'vue';

import PageContainer from '@/components/PageContainer.vue';
import { messages } from '@/mock/portal';
import type { MessageItem } from '@/types/portal';

const tabs = [
  { key: 'all', label: '全部消息' },
  { key: 'reply', label: '回复我' },
  { key: 'mention', label: '@我' },
  { key: 'like', label: '收到的赞' },
  { key: 'system', label: '系统通知' },
];

const activeTab = ref('all');
const list = ref<MessageItem[]>(messages.map((m) => ({ ...m })));

const filtered = computed(() =>
  activeTab.value === 'all' ? list.value : list.value.filter((m) => m.type === activeTab.value),
);

function unreadCount(key: string) {
  return list.value.filter((m) => m.unread && (key === 'all' || m.type === key)).length;
}

function markRead(item: MessageItem) {
  item.unread = false;
}
</script>

<template>
  <PageContainer>
    <h1 class="page-title">消息</h1>
    <div class="msg-card">
      <aside class="msg-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="tab-item"
          :class="{ active: activeTab === tab.key }"
          @click="activeTab = tab.key"
        >
          <span>{{ tab.label }}</span>
          <span v-if="unreadCount(tab.key)" class="tab-badge">{{ unreadCount(tab.key) }}</span>
        </button>
      </aside>
      <div class="msg-list">
        <button
          v-for="item in filtered"
          :key="item.id"
          type="button"
          class="msg-row"
          @click="markRead(item)"
        >
          <span class="msg-avatar" :style="{ background: item.color }">{{ item.from.slice(0, 1) }}</span>
          <span class="msg-main">
            <span class="msg-from">{{ item.from }}</span>
            <span class="msg-content">{{ item.content }}</span>
          </span>
          <span class="msg-side">
            <span class="msg-time">{{ item.time }}</span>
            <span v-if="item.unread" class="msg-dot" />
          </span>
        </button>
        <div v-if="!filtered.length" class="msg-empty">暂无消息</div>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.page-title {
  margin: 0 0 16px;
  font-size: 22px;
  color: var(--text-primary);
}

.msg-card {
  display: flex;
  min-height: 480px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.msg-tabs {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 180px;
  flex-shrink: 0;
  padding: 14px 10px;
  border-right: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-lighter);
}

.tab-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border: none;
  background: transparent;
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-regular);
  cursor: pointer;
}

.tab-item:hover {
  background: var(--el-fill-color);
}

.tab-item.active {
  background: var(--bg-card);
  color: var(--el-color-primary);
  font-weight: 600;
}

.tab-badge {
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

.msg-list {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.msg-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  border: none;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.msg-row:last-child {
  border-bottom: none;
}

.msg-row:hover {
  background: var(--el-fill-color-lighter);
}

.msg-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  flex-shrink: 0;
}

.msg-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.msg-from {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.msg-content {
  font-size: 13px;
  color: var(--text-regular);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-side {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.msg-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.msg-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--el-color-primary);
}

.msg-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  font-size: 14px;
}
</style>
