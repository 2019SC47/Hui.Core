<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Check, Delete } from '@element-plus/icons-vue';
import { useRouter } from 'vue-router';

import * as notificationApi from '@/api/modules/notification';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { NOTIFICATION_TYPES, type NotificationDto } from '@/types/notification';
import { formatRelativeTime } from '@/utils/format';

/** 通知中心：走 Core /api/v1/notifications，按类型细分与已读管理 */

const PAGE_SIZE = 20;

const router = useRouter();

const items = ref<NotificationDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const unreadTotal = ref(0);
const unreadByType = ref<Record<string, number>>({});
const loading = ref(false);
const error = ref('');
const onlyUnread = ref(false);
const type = ref('');

const hasMore = computed(() => items.value.length < total.value);

function typeLabel(key: string): string {
  return NOTIFICATION_TYPES.find((item) => item.key === key)?.label ?? key;
}

async function load(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  }
  error.value = '';
  try {
    const page = await notificationApi.getNotifications({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      isRead: onlyUnread.value ? false : undefined,
      type: type.value || undefined,
    });
    items.value = pageIndex.value === 1 ? page.items : [...items.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    error.value = '通知加载失败，请稍后重试';
  } finally {
    loading.value = false;
  }
}

async function loadSummary() {
  try {
    const summary = await notificationApi.getUnreadSummary();
    unreadTotal.value = summary.total;
    unreadByType.value = summary.byType ?? {};
  } catch {
    unreadTotal.value = 0;
    unreadByType.value = {};
  }
}

/** 筛选变化统一由 watch 触发重载 */
function selectType(key: string) {
  type.value = type.value === key ? '' : key;
}

async function markRead(item: NotificationDto) {
  if (item.isRead) {
    return;
  }
  await notificationApi.markRead(item.id);
  item.isRead = true;
  unreadTotal.value = Math.max(0, unreadTotal.value - 1);
  if (type.value === item.type) {
    unreadByType.value[item.type] = Math.max(0, (unreadByType.value[item.type] ?? 0) - 1);
  }
}

async function markAllRead() {
  await notificationApi.markAllRead();
  ElMessage.success('已全部标记为已读');
  await Promise.all([load(true), loadSummary()]);
}

async function remove(item: NotificationDto) {
  await notificationApi.deleteNotification(item.id);
  items.value = items.value.filter((entry) => entry.id !== item.id);
  total.value = Math.max(0, total.value - 1);
}

async function clearRead() {
  try {
    await ElMessageBox.confirm('已读通知会被清空，确认执行？', '清空已读', {
      type: 'warning',
      confirmButtonText: '清空',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  await notificationApi.clearRead();
  ElMessage.success('已清空已读通知');
  await load(true);
}

/** 按业务类型跳转到对应内容，没有落地页的类型只标记已读 */
async function openItem(item: NotificationDto) {
  await markRead(item);
  const bizType = item.bizType?.toLowerCase() ?? '';
  if (bizType === 'blog' && item.bizId) {
    void router.push({ name: 'blog-detail', params: { id: item.bizId } });
    return;
  }
  if (bizType === 'forum' && item.bizId) {
    void router.push({ name: 'forum-topic', params: { id: item.bizId } });
    return;
  }
  if (bizType === 'video' && item.bizId) {
    void router.push({ name: 'video-detail', params: { id: item.bizId } });
    return;
  }
  if (bizType === 'space') {
    void router.push({ name: 'dynamic' });
    return;
  }
  if (bizType === 'chat') {
    void router.push({ name: 'messages' });
  }
}

onMounted(async () => {
  await load(true);
  void loadSummary();
});

watch([type, onlyUnread], () => {
  void load(true);
});
</script>

<template>
  <div class="notification-page">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">通知</h2>
          <p class="page-subtitle">
            共 {{ total }} 条<span v-if="unreadTotal"> · {{ unreadTotal }} 条未读</span>
          </p>
        </div>
        <div class="head-actions">
          <el-button size="small" :icon="Check" :disabled="!unreadTotal" @click="markAllRead">
            全部已读
          </el-button>
          <el-button size="small" :icon="Delete" @click="clearRead">清空已读</el-button>
        </div>
      </header>

      <div class="filter-bar">
        <div class="pill-group">
          <button
            type="button"
            class="pill"
            :class="{ active: type === '' }"
            @click="selectType('')"
          >
            全部
          </button>
          <button
            v-for="item in NOTIFICATION_TYPES"
            :key="item.key"
            type="button"
            class="pill"
            :class="{ active: type === item.key }"
            @click="selectType(item.key)"
          >
            {{ item.label }}
            <span v-if="unreadByType[item.key]" class="pill-badge">{{ unreadByType[item.key] }}</span>
          </button>
        </div>
        <el-switch v-model="onlyUnread" size="small" inactive-text="只看未读" />
      </div>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="load(true)" />
      <StateEmpty v-else-if="!items.length" description="暂无通知" />

      <template v-else>
        <div class="list">
          <article
            v-for="item in items"
            :key="item.id"
            class="notice"
            :class="{ unread: !item.isRead }"
            @click="openItem(item)"
          >
            <span class="dot" />
            <UserAvatar :name="item.actorNickname" :avatar="item.actorAvatar" :size="36" brand />
            <div class="notice-main">
              <div class="notice-head">
                <span class="type-tag">{{ typeLabel(item.type) }}</span>
                <span class="notice-title ellipsis-1">{{ item.title }}</span>
              </div>
              <p v-if="item.content" class="notice-content ellipsis-2">{{ item.content }}</p>
              <span class="notice-time">{{ formatRelativeTime(item.createdAt) }}</span>
            </div>
            <div class="notice-ops">
              <button
                v-if="!item.isRead"
                type="button"
                class="op"
                title="标记已读"
                @click.stop="markRead(item)"
              >
                已读
              </button>
              <button type="button" class="op danger" title="删除" @click.stop="remove(item)">
                删除
              </button>
            </div>
          </article>
        </div>

        <div v-if="hasMore" class="load-more">
          <el-button @click="pageIndex += 1; load()">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.notification-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.head-actions {
  display: flex;
  gap: 8px;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-line);
  background: var(--bg-panel);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pill.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.pill-badge {
  padding: 0 5px;
  border-radius: 8px;
  background: var(--el-color-danger);
  color: #fff;
  font-size: 10px;
}

.list {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-line);
  border-radius: 12px;
  background: var(--bg-panel);
  overflow: hidden;
}

.notice {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border-subtle);
  cursor: pointer;
  transition: background 0.15s ease;
}

.notice:last-child {
  border-bottom: none;
}

.notice:hover {
  background: var(--bg-hover);
}

.notice.unread {
  background: var(--bg-active);
}

.dot {
  position: absolute;
  left: 5px;
  top: 18px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--el-color-primary);
  opacity: 0;
}

.notice.unread .dot {
  opacity: 1;
}

.notice-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.notice-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.type-tag {
  flex: none;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--bg-panel-subtle);
  font-size: 11px;
  color: var(--el-color-primary);
}

.notice-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.notice-content {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-regular);
}

.notice-time {
  font-size: 11px;
  color: var(--text-placeholder);
}

.notice-ops {
  display: flex;
  gap: 10px;
  flex: none;
}

.op {
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
}

.op:hover {
  color: var(--el-color-primary);
}

.op.danger:hover {
  color: var(--el-color-danger);
}
</style>
