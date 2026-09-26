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

const subTypes: Record<string, string[]> = {
  reply: ['评论', '动态', '论坛'],
  mention: ['评论', '动态', '论坛'],
  like: ['评论', '动态', '投稿', '收藏'],
  system: ['账号', '公告', '创作'],
};

const emptyText: Record<string, string> = {
  all: '暂无消息',
  reply: '还没有人回复你',
  mention: '还没有人 @ 你',
  like: '还没有收到赞',
  system: '暂无系统通知',
};

const activeTab = ref('all');
const activeSub = ref('全部');
const list = ref<MessageItem[]>(messages.map((m) => ({ ...m })));

const subOptions = computed(() => (activeTab.value === 'all' ? [] : subTypes[activeTab.value] ?? []));

const filtered = computed(() => {
  const byTab = activeTab.value === 'all' ? list.value : list.value.filter((m) => m.type === activeTab.value);
  if (activeTab.value === 'all' || activeSub.value === '全部') return byTab;
  return byTab.filter((m) => m.subType === activeSub.value);
});

const unreadTotal = computed(() => list.value.filter((m) => m.unread).length);

function unreadCount(key: string) {
  return list.value.filter((m) => m.unread && (key === 'all' || m.type === key)).length;
}

function subCount(sub: string) {
  return list.value.filter((m) => m.type === activeTab.value && m.unread && m.subType === sub).length;
}

function switchTab(key: string) {
  activeTab.value = key;
  activeSub.value = '全部';
}

function markRead(item: MessageItem) {
  item.unread = false;
}

function markAllRead() {
  const ids = new Set(filtered.value.map((m) => m.id));
  list.value.forEach((m) => {
    if (ids.has(m.id)) m.unread = false;
  });
}
</script>

<template>
  <PageContainer>
    <div class="head-row">
      <h1 class="page-title">消息中心</h1>
      <button v-if="unreadTotal" type="button" class="read-btn" @click="markAllRead">全部已读</button>
    </div>

    <div class="msg-card">
      <aside class="msg-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          class="tab-item"
          :class="{ active: activeTab === tab.key }"
          @click="switchTab(tab.key)"
        >
          <span>{{ tab.label }}</span>
          <span v-if="unreadCount(tab.key)" class="tab-badge">{{ unreadCount(tab.key) }}</span>
        </button>
      </aside>

      <div class="msg-main">
        <div v-if="subOptions.length" class="sub-bar">
          <button
            type="button"
            class="sub-chip"
            :class="{ active: activeSub === '全部' }"
            @click="activeSub = '全部'"
          >
            全部
          </button>
          <button
            v-for="sub in subOptions"
            :key="sub"
            type="button"
            class="sub-chip"
            :class="{ active: activeSub === sub }"
            @click="activeSub = sub"
          >
            {{ sub }}
            <em v-if="subCount(sub)" class="sub-count">{{ subCount(sub) }}</em>
          </button>
        </div>

        <div class="msg-list">
          <button
            v-for="item in filtered"
            :key="item.id"
            type="button"
            class="msg-row"
            :class="{ unread: item.unread }"
            @click="markRead(item)"
          >
            <span class="msg-avatar" :style="{ background: item.color }">{{ item.from.slice(0, 1) }}</span>
            <span class="msg-body">
              <span class="msg-line">
                <span class="msg-from">{{ item.from }}</span>
                <span class="msg-tag">{{ item.subType }}</span>
                <span class="msg-content">{{ item.content }}</span>
              </span>
              <span v-if="item.target" class="msg-target">《{{ item.target }}》</span>
              <span v-if="item.quote" class="msg-quote">{{ item.quote }}</span>
            </span>
            <span class="msg-side">
              <span class="msg-time">{{ item.time }}</span>
              <span v-if="item.unread" class="msg-dot" />
            </span>
          </button>
          <div v-if="!filtered.length" class="msg-empty">{{ emptyText[activeTab] }}</div>
        </div>
      </div>
    </div>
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

.read-btn {
  padding: 6px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-regular);
  font-size: 13px;
  cursor: pointer;
}

.read-btn:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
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

.msg-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sub-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.sub-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 999px;
  background: transparent;
  color: var(--text-regular);
  font-size: 13px;
  cursor: pointer;
}

.sub-chip:hover {
  border-color: var(--el-color-primary-light-3);
  color: var(--el-color-primary);
}

.sub-chip.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-weight: 600;
}

.sub-count {
  min-width: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--el-color-danger);
  color: #fff;
  font-size: 11px;
  font-style: normal;
  line-height: 16px;
  text-align: center;
}

.msg-list {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.msg-row {
  display: flex;
  align-items: flex-start;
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

.msg-row.unread {
  background: var(--el-color-primary-light-9);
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

.msg-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.msg-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.msg-from {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  flex-shrink: 0;
}

.msg-tag {
  padding: 1px 8px;
  border-radius: 4px;
  background: var(--el-fill-color);
  color: var(--text-secondary);
  font-size: 12px;
  flex-shrink: 0;
}

.msg-content {
  font-size: 13px;
  color: var(--text-regular);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-target {
  font-size: 13px;
  color: var(--el-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-quote {
  padding: 6px 10px;
  border-left: 3px solid var(--el-border-color);
  background: var(--el-fill-color-lighter);
  border-radius: 0 6px 6px 0;
  font-size: 13px;
  color: var(--text-regular);
}

.msg-side {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  padding-top: 2px;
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
