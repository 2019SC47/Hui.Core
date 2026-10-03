<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Bell,
  ChatDotRound,
  Check,
  CircleCheck,
  Delete,
  Reading,
  Sunny,
  Warning,
} from '@element-plus/icons-vue';

import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import Pagination from '@/components/Pagination.vue';
import {
  clearReadNotifications,
  deleteNotification,
  getNotifications,
  getUnreadSummary,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/api/modules/notification';
import type { NotificationDto, NotificationUnreadSummaryDto } from '@/types/notification';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { formatRelativeTime } from '@/utils/format';

const route = useRoute();
const router = useRouter();

const navTabs = [
  { key: 'all', label: '全部通知', icon: Bell },
  { key: 'reply', label: '回复我的', icon: Reading },
  { key: 'mention', label: '@ 我的', icon: Sunny },
  { key: 'like', label: '收到的赞', icon: CircleCheck },
  { key: 'system', label: '系统通知', icon: Warning },
  { key: 'chat', label: '我的私信', icon: ChatDotRound, isLink: true },
];

function getInitialTab(): string {
  const queryTab = route.query.tab;
  if (typeof queryTab === 'string') {
    const valid = navTabs.map((t) => t.key);
    if (valid.includes(queryTab)) return queryTab;
  }
  return 'all';
}

const activeTab = ref(getInitialTab());
const loading = ref(false);
const errorMsg = ref('');
const notificationList = ref<NotificationDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const pageSize = ref(20);

const unreadSummary = ref<NotificationUnreadSummaryDto>({
  total: 0,
  byType: {},
});

async function loadUnreadSummary() {
  try {
    const res = await getUnreadSummary();
    if (res) {
      unreadSummary.value = res;
    }
  } catch {
    // 忽略未读数失败
  }
}

async function loadData() {
  if (activeTab.value === 'chat') {
    router.push('/chat');
    return;
  }

  loading.value = true;
  errorMsg.value = '';

  try {
    const typeParam = activeTab.value === 'all' ? undefined : activeTab.value;
    const res = await getNotifications({
      type: typeParam,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });
    if (res) {
      notificationList.value = res.items || [];
      total.value = res.totalCount || 0;
    }
  } catch (err: any) {
    errorMsg.value = err?.message || '获取通知列表失败，请稍后重试';
    notificationList.value = [];
  } finally {
    loading.value = false;
  }
}

function switchTab(key: string) {
  if (key === 'chat') {
    router.push('/chat');
    return;
  }
  activeTab.value = key;
  pageIndex.value = 1;
  router.replace({ query: { ...route.query, tab: key } });
  loadData();
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  loadData();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function handleMarkRead(item: NotificationDto) {
  if (item.isRead) return;
  try {
    await markNotificationRead(item.id);
    item.isRead = true;
    loadUnreadSummary();
  } catch (err: any) {
    ElMessage.error(err?.message || '标记已读失败');
  }
}

async function handleMarkAllRead() {
  try {
    await markAllNotificationsRead();
    notificationList.value.forEach((x) => (x.isRead = true));
    ElMessage.success('已全部标记为已读');
    loadUnreadSummary();
  } catch (err: any) {
    ElMessage.error(err?.message || '操作失败');
  }
}

async function handleClearRead() {
  try {
    await ElMessageBox.confirm('确定清空所有已读通知吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    });
    await clearReadNotifications();
    ElMessage.success('已清空已读通知');
    loadData();
    loadUnreadSummary();
  } catch {}
}

async function handleDelete(id: string, e: Event) {
  e.stopPropagation();
  try {
    await deleteNotification(id);
    ElMessage.success('已删除');
    loadData();
    loadUnreadSummary();
  } catch (err: any) {
    ElMessage.error(err?.message || '删除失败');
  }
}

function handleNotificationClick(item: NotificationDto) {
  void handleMarkRead(item);
  if (item.bizType && item.bizId) {
    const bt = item.bizType.toLowerCase();
    if (bt === 'blog') router.push(`/blog/${item.bizId}`);
    else if (bt === 'forum' || bt === 'topic' || bt === 'forum-topic') router.push(`/forum/topic/${item.bizId}`);
    else if (bt === 'video') router.push(`/video/${item.bizId}`);
    else if (bt === 'space-post') router.push('/dynamic');
    else if (bt === 'space' || bt === 'user') router.push(`/space/${item.bizId}`);
  }
}

function goActorSpace(actorUserId?: string | null, e?: Event) {
  if (e) e.stopPropagation();
  if (actorUserId) {
    router.push(`/space/${actorUserId}`);
  }
}

watch(
  () => route.query.tab,
  (tab) => {
    if (typeof tab === 'string') {
      const match = navTabs.find((t) => t.key === tab);
      if (match && match.key !== activeTab.value) {
        activeTab.value = match.key;
        pageIndex.value = 1;
        loadData();
      }
    }
  },
);

onMounted(() => {
  loadData();
  loadUnreadSummary();
});
</script>

<template>
  <div class="message-page">
    <div class="message-container">
      <!-- 左侧导航栏 -->
      <aside class="message-sidebar">
        <div class="sidebar-header">
          <el-icon :size="18"><Bell /></el-icon>
          <span class="header-title">消息中心</span>
        </div>
        <nav class="sidebar-nav">
          <button
            v-for="tab in navTabs"
            :key="tab.key"
            type="button"
            class="nav-tab-btn"
            :class="{ 'is-active': activeTab === tab.key, 'is-link': tab.isLink }"
            @click="switchTab(tab.key)"
          >
            <el-icon :size="16"><component :is="tab.icon" /></el-icon>
            <span class="nav-label">{{ tab.label }}</span>
            <span
              v-if="!tab.isLink && (tab.key === 'all' ? unreadSummary.total : (unreadSummary.byType[tab.key] || 0)) > 0"
              class="unread-badge"
            >
              {{ tab.key === 'all' ? unreadSummary.total : unreadSummary.byType[tab.key] }}
            </span>
          </button>
        </nav>
      </aside>

      <!-- 右侧主体内容区 -->
      <main class="message-main">
        <div class="main-header">
          <h2 class="current-title">
            {{ navTabs.find((t) => t.key === activeTab)?.label || '全部通知' }}
          </h2>
          <div class="header-actions">
            <button type="button" class="action-btn" @click="handleMarkAllRead">
              <el-icon :size="14"><Check /></el-icon>
              <span>全部已读</span>
            </button>
            <button type="button" class="action-btn clear-btn" @click="handleClearRead">
              <el-icon :size="14"><Delete /></el-icon>
              <span>清空已读</span>
            </button>
          </div>
        </div>

        <!-- 三态展示 -->
        <StateLoading v-if="loading" text="加载通知列表中..." />
        <StateError v-else-if="errorMsg" :description="errorMsg" @retry="loadData" />
        <StateEmpty
          v-else-if="!notificationList.length"
          title="暂无相关通知"
          description="当有人回复你、点赞或发送系统提醒时会展示在这里"
        />

        <!-- 通知列表 -->
        <template v-else>
          <div class="notification-list">
            <div
              v-for="item in notificationList"
              :key="item.id"
              class="notification-card"
              :class="{ 'is-unread': !item.isRead }"
              @click="handleNotificationClick(item)"
            >
              <!-- 触发者头像或系统图标 -->
              <div class="card-avatar-wrap" @click="goActorSpace(item.actorUserId, $event)">
                <img
                  v-if="item.actorAvatar"
                  :src="item.actorAvatar"
                  class="card-avatar"
                  :alt="item.actorNickname || '用户'"
                  @error="($event.target as HTMLImageElement).src = DEFAULT_AVATAR"
                />
                <div v-else class="system-icon-box">
                  <el-icon :size="20"><Bell /></el-icon>
                </div>
              </div>

              <!-- 通知文本区 -->
              <div class="card-content-wrap">
                <div class="card-top-line">
                  <span class="actor-name" @click="goActorSpace(item.actorUserId, $event)">
                    {{ item.actorNickname || '系统通知' }}
                  </span>
                  <span class="notify-title">{{ item.title }}</span>
                  <span class="notify-time">{{ formatRelativeTime(item.createdAt) }}</span>
                </div>

                <div v-if="item.content" class="card-desc">
                  {{ item.content }}
                </div>
              </div>

              <!-- 右侧未读小圆点与删除操作 -->
              <div class="card-tail">
                <span v-if="!item.isRead" class="unread-dot" title="未读"></span>
                <button
                  type="button"
                  class="delete-btn"
                  title="删除此通知"
                  @click="handleDelete(item.id, $event)"
                >
                  <el-icon :size="14"><Delete /></el-icon>
                </button>
              </div>
            </div>
          </div>

          <div v-if="total > pageSize" class="pagination-wrap">
            <Pagination
              :page-index="pageIndex"
              :page-size="pageSize"
              :total="total"
              @change="handlePageChange"
            />
          </div>
        </template>
      </main>
    </div>
  </div>
</template>

<style scoped>
.message-page {
  min-height: calc(100vh - 64px);
  padding: 24px 0 60px;
  background: var(--bg-page);
}

.message-container {
  display: flex;
  gap: 20px;
  max-width: 1140px;
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

.message-sidebar {
  flex: 0 0 200px;
  background: var(--bg-card);
  border-radius: 12px;
  padding: 16px 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  align-self: flex-start;
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px 14px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 8px;
  color: var(--text-primary);
  font-weight: 600;
  font-size: 15px;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-tab-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 14px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
}

.nav-tab-btn:hover {
  color: #00aeec;
  background: var(--hover-mask);
}

.nav-tab-btn.is-active {
  color: #00aeec;
  background: rgba(0, 174, 236, 0.08);
  font-weight: 600;
}

.nav-tab-btn.is-link {
  color: #00aeec;
}

.nav-label {
  flex: 1;
  text-align: left;
}

.unread-badge {
  padding: 1px 6px;
  border-radius: 10px;
  background: #ff4d4f;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
}

.message-main {
  flex: 1;
  min-width: 0;
  background: var(--bg-card);
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.main-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 16px;
}

.current-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.action-btn:hover {
  border-color: #00aeec;
  color: #00aeec;
}

.action-btn.clear-btn:hover {
  border-color: #ff4d4f;
  color: #ff4d4f;
}

.notification-list {
  display: flex;
  flex-direction: column;
}

.notification-card {
  display: flex;
  gap: 16px;
  padding: 16px 12px;
  border-bottom: 1px solid var(--border-color);
  cursor: pointer;
  transition: background 0.15s ease;
  border-radius: 8px;
}

.notification-card:last-child {
  border-bottom: none;
}

.notification-card:hover {
  background: var(--hover-mask);
}

.notification-card.is-unread {
  background: rgba(0, 174, 236, 0.02);
}

.card-avatar-wrap {
  flex-shrink: 0;
}

.card-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  object-fit: cover;
}

.system-icon-box {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 174, 236, 0.1);
  color: #00aeec;
}

.card-content-wrap {
  flex: 1;
  min-width: 0;
}

.card-top-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.actor-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-primary);
}

.actor-name:hover {
  color: #00aeec;
}

.notify-title {
  font-size: 14px;
  color: var(--text-primary);
}

.notify-time {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-secondary);
}

.card-desc {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
  background: var(--bg-page);
  padding: 8px 12px;
  border-radius: 6px;
  margin-top: 6px;
}

.card-tail {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: space-between;
  flex-shrink: 0;
}

.unread-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #00aeec;
}

.delete-btn {
  opacity: 0;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.notification-card:hover .delete-btn {
  opacity: 1;
}

.delete-btn:hover {
  color: #ff4d4f;
  background: rgba(255, 77, 79, 0.1);
}

.pagination-wrap {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

@media (max-width: 768px) {
  .message-container {
    flex-direction: column;
  }
  .message-sidebar {
    width: 100%;
  }
}
</style>
