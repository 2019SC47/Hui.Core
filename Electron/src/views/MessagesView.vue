<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import {
  ChatDotRound,
  Folder,
  Picture,
  Promotion,
  Refresh,
  Search,
} from '@element-plus/icons-vue';

import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useAuthStore } from '@/stores/auth';
import { useChatStore } from '@/stores/chat';
import type { ChatMessageDto, ChatSessionDto } from '@/types/chat';
import { formatDateTime, formatRelativeTime } from '@/utils/format';

const chat = useChatStore();
const auth = useAuthStore();

const keyword = ref('');
const draft = ref('');
const scrollRef = ref<{ setScrollTop: (top: number) => void } | null>(null);

const filteredSessions = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  if (!text) {
    return chat.sessions;
  }
  return chat.sessions.filter((session) => (session.name ?? '').toLowerCase().includes(text));
});

function sessionTypeLabel(type: string): string {
  if (type === 'group') return '群聊';
  if (type === 'room') return '聊天室';
  return '私聊';
}

function previewText(session: ChatSessionDto): string {
  const message = session.lastMessage;
  if (!message) return '暂无消息';
  if (message.messageType === 'image') return '[图片]';
  if (message.messageType === 'file') return '[文件]';
  return message.content ?? '';
}

function isMine(message: ChatMessageDto): boolean {
  return message.senderId === auth.userId;
}

function scrollToBottom() {
  void nextTick(() => scrollRef.value?.setScrollTop(Number.MAX_SAFE_INTEGER));
}

async function selectSession(session: ChatSessionDto) {
  if (chat.activeSessionId === session.id) return;
  await chat.openSession(session.id);
  scrollToBottom();
}

async function sendMessage() {
  const text = draft.value.trim();
  if (!text || chat.sending) return;
  draft.value = '';
  try {
    await chat.sendText(text);
    scrollToBottom();
  } catch {
    draft.value = text;
    ElMessage.error('消息发送失败，请稍后重试');
  }
}

function handleEnter(event: KeyboardEvent) {
  if (event.shiftKey) return;
  event.preventDefault();
  void sendMessage();
}

watch(
  () => chat.activeMessages.length,
  () => {
    if (document.hasFocus()) {
      scrollToBottom();
    }
  },
);
</script>

<template>
  <div class="messages-container">
    <!-- 左侧二级会话列表 (NTQQ 风格毛玻璃卡片分栏) -->
    <aside class="session-sidebar glass-effect">
      <div class="sidebar-head">
        <div class="search-wrap">
          <el-input
            v-model="keyword"
            placeholder="搜索会话..."
            :prefix-icon="Search"
            size="small"
            clearable
          />
        </div>
        <div class="conn-badge" :class="{ online: chat.connected }">
          <span class="status-indicator" />
          <span class="status-text">{{ chat.connected ? '实时就绪' : '未连接' }}</span>
        </div>
      </div>

      <div class="sidebar-list-wrap">
        <StateLoading v-if="chat.sessionsLoading" :rows="6" />
        <StateError
          v-else-if="chat.sessionsError"
          :description="chat.sessionsError"
          @retry="chat.loadSessions()"
        />
        <StateEmpty v-else-if="!filteredSessions.length" :description="keyword ? '无匹配会话' : '暂无消息记录'" />
        <ul v-else class="session-items">
          <li v-for="session in filteredSessions" :key="session.id">
            <div
              class="session-card"
              :class="{ active: session.id === chat.activeSessionId }"
              @click="selectSession(session)"
            >
              <div class="avatar-cell">
                <UserAvatar
                  :name="session.name ?? sessionTypeLabel(session.type)"
                  :avatar="session.avatar"
                  :size="40"
                  brand
                />
              </div>

              <div class="session-info">
                <div class="line-top">
                  <span class="session-title ellipsis-1">{{ session.name ?? '未命名会话' }}</span>
                  <span class="session-time">{{ formatRelativeTime(session.lastMessage?.createdAt ?? null) }}</span>
                </div>
                <div class="line-bottom">
                  <span class="session-snippet ellipsis-1">{{ previewText(session) }}</span>
                  <span v-if="session.unreadCount" class="badge-pill">{{ session.unreadCount > 99 ? '99+' : session.unreadCount }}</span>
                  <span v-else class="tag-type">{{ sessionTypeLabel(session.type) }}</span>
                </div>
              </div>
            </div>
          </li>
        </ul>
      </div>
    </aside>

    <!-- 右侧：现代化聊天主视窗 -->
    <section class="chat-viewport">
      <template v-if="chat.activeSession">
        <!-- 沉浸式视窗标题头 -->
        <header class="chat-header glass-effect">
          <div class="header-details">
            <div class="title-row">
              <h2 class="session-name">{{ chat.activeSession.name ?? '未命名会话' }}</h2>
              <span class="tag-chip">{{ sessionTypeLabel(chat.activeSession.type) }}</span>
            </div>
            <p class="session-sub">
              <template v-if="chat.activeSession.type !== 'private'">
                {{ chat.activeSession.memberCount }} 位成员 · {{ chat.activeSession.onlineCount }} 人在线
              </template>
              <template v-else>
                与 {{ chat.activeSession.name }} 的私聊加密信道
              </template>
            </p>
          </div>

          <div class="header-actions">
            <button
              class="action-btn"
              type="button"
              title="刷新消息"
              :disabled="chat.messagesLoading"
              @click="chat.loadMessages(chat.activeSessionId)"
            >
              <el-icon :size="16" :class="{ 'is-loading': chat.messagesLoading }"><Refresh /></el-icon>
            </button>
          </div>
        </header>

        <!-- 聊天气泡消息流 -->
        <el-scrollbar ref="scrollRef" class="chat-scroller">
          <StateLoading v-if="chat.messagesLoading && !chat.activeMessages.length" :rows="6" />
          <StateError
            v-else-if="chat.messagesError"
            :description="chat.messagesError"
            @retry="chat.loadMessages(chat.activeSessionId)"
          />
          <StateEmpty v-else-if="!chat.activeMessages.length" description="信道畅通，向对方发个问候吧" />
          <ul v-else class="messages-flow">
            <li
              v-for="message in chat.activeMessages"
              :key="message.id"
              class="message-row"
              :class="{ 'is-self': isMine(message) }"
            >
              <UserAvatar :name="message.senderName" :avatar="message.senderAvatar" :size="36" />
              <div class="message-bubble-wrapper">
                <div class="message-header-info">
                  <span class="sender-tag">{{ isMine(message) ? '我' : (message.senderName ?? '用户') }}</span>
                  <span class="time-tag">{{ formatDateTime(message.createdAt) }}</span>
                </div>
                <div class="bubble-body">
                  <img v-if="message.messageType === 'image'" :src="message.fileUrl ?? ''" alt="图片" class="image-bubble" />
                  <span v-else-if="message.messageType === 'file'" class="file-bubble">
                    <el-icon :size="16"><Folder /></el-icon>
                    <span>附件：{{ message.content ?? message.fileUrl }}</span>
                  </span>
                  <span v-else class="text-bubble">{{ message.content }}</span>
                </div>
              </div>
            </li>
          </ul>
        </el-scrollbar>

        <!-- 现代化快捷输入面板 -->
        <footer class="chat-compose-box">
          <div class="compose-toolbar">
            <button class="tool-btn" type="button" title="发送图片 (后续接入)">
              <el-icon :size="16"><Picture /></el-icon>
            </button>
            <button class="tool-btn" type="button" title="发送文件 (后续接入)">
              <el-icon :size="16"><Folder /></el-icon>
            </button>
            <span class="spacer" />
            <span class="compose-hint">按 Enter 发送，Shift + Enter 换行</span>
          </div>

          <div class="input-text-area">
            <textarea
              v-model="draft"
              rows="3"
              class="modern-textarea"
              placeholder="发送消息..."
              @keydown.enter="handleEnter"
            />
            <button
              class="send-btn"
              type="button"
              :disabled="!draft.trim() || chat.sending"
              @click="sendMessage"
            >
              <el-icon :size="15"><Promotion /></el-icon>
              <span>发送</span>
            </button>
          </div>
        </footer>
      </template>

      <!-- 未选中任何会话时的空状态占位 (极简插画感) -->
      <div v-else class="empty-viewport">
        <div class="empty-icon-capsule">
          <el-icon :size="32"><ChatDotRound /></el-icon>
        </div>
        <h3 class="empty-title">开启即时交流</h3>
        <p class="empty-desc">在左侧列表选择会话以载入历史记录，支持 SignalR 实时双向推送</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.messages-container {
  display: flex;
  height: 100%;
  width: 100%;
  overflow: hidden;
}

/* 左侧会话分栏 */
.session-sidebar {
  display: flex;
  flex-direction: column;
  width: 280px;
  flex: none;
  border-right: 1px solid var(--border-line);
}

.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border-subtle);
}

.search-wrap {
  flex: 1;
}

.conn-badge {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--bg-hover);
}

.status-indicator {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-placeholder);
}

.conn-badge.online .status-indicator {
  background: #34c759;
}

.status-text {
  font-size: 11px;
  color: var(--text-secondary);
}

.sidebar-list-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 8px 10px;
}

.session-items {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.session-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s var(--ease-smooth);
}

.session-card:hover {
  background: var(--bg-hover);
}

.session-card.active {
  background: var(--bg-active);
}

.avatar-cell {
  flex: none;
}

.session-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.line-top,
.line-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.session-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.session-time {
  font-size: 11px;
  color: var(--text-placeholder);
}

.session-snippet {
  font-size: 12px;
  color: var(--text-secondary);
}

.badge-pill {
  font-size: 10px;
  font-weight: 600;
  padding: 0 6px;
  line-height: 16px;
  border-radius: 8px;
  background: var(--el-color-primary);
  color: #fff;
  flex: none;
}

.tag-type {
  font-size: 10px;
  color: var(--text-placeholder);
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--bg-hover);
  flex: none;
}

/* 右侧聊天视口 */
.chat-viewport {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background: var(--bg-panel);
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 20px;
  border-bottom: 1px solid var(--border-line);
}

.header-details {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.session-name {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.tag-chip {
  font-size: 10px;
  color: var(--text-regular);
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--bg-hover-strong);
}

.session-sub {
  margin: 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: background 0.15s;
}

.action-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}


/* 消息流 */
.chat-scroller {
  flex: 1;
  min-height: 0;
  padding: 18px 24px;
}

.messages-flow {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.message-row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.message-row.is-self {
  flex-direction: row-reverse;
}

.message-bubble-wrapper {
  max-width: 65%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.message-header-info {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-secondary);
}

.message-row.is-self .message-header-info {
  justify-content: flex-end;
}

.bubble-body {
  display: inline-block;
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.55;
  word-break: break-word;
  background: var(--bg-panel-subtle);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
}

.message-row.is-self .bubble-body {
  background: var(--bg-active-solid);
  color: #ffffff;
  border-color: transparent;
}

.image-bubble {
  max-width: 260px;
  border-radius: 8px;
  display: block;
}

.file-bubble {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 输入控制区 */
.chat-compose-box {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--border-line);
  background: var(--bg-panel);
  padding: 10px 18px 14px;
}

.compose-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 6px;
}

.tool-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
}

.tool-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.spacer {
  flex: 1;
}

.compose-hint {
  font-size: 11px;
  color: var(--text-placeholder);
}

.input-text-area {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.modern-textarea {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  resize: none;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-primary);
  font-family: inherit;
}

.modern-textarea::placeholder {
  color: var(--text-placeholder);
}

.send-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 8px;
  border: none;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s var(--ease-spring);
  box-shadow: 0 2px 6px rgba(251, 114, 153, 0.3);
}

.send-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.05);
}

.send-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  box-shadow: none;
}

/* 空视口 */
.empty-viewport {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--text-placeholder);
  padding: 40px;
  text-align: center;
}

.empty-icon-capsule {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 20px;
  background: var(--bg-panel-subtle);
  border: 1px solid var(--border-line);
  color: var(--text-placeholder);
  margin-bottom: 16px;
}

.empty-title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-regular);
}

.empty-desc {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
  max-width: 300px;
}
</style>
