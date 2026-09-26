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
.messages {
  display: flex;
  height: 100%;
}

.sessions {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 246px;
  background: var(--bg-rail);
  border-right: 1px solid var(--border-line);
}

.sessions-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--border-subtle);
}

.conn-state {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-placeholder);
}

.dot.on {
  background: #34c759;
}

.sessions-body {
  flex: 1;
  overflow: auto;
  padding: 6px;
}

.session-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.session {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.session:hover {
  background: var(--bg-hover);
}

.session.active {
  background: var(--bg-active);
}

.session-main {
  flex: 1;
  min-width: 0;
}

.session-top,
.session-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.session-name {
  font-size: 13px;
  color: var(--text-primary);
}

.session-time,
.session-type,
.session-preview {
  font-size: 11px;
  color: var(--text-secondary);
}

.session-preview {
  font-size: 12px;
}

.session-type {
  flex: none;
}

.chat {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background: var(--bg-panel);
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--border-line);
}

.chat-title h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.chat-title p {
  margin: 3px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.chat-body {
  flex: 1;
  min-height: 0;
  padding: 16px 18px;
}

.message-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.message {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.message.mine {
  flex-direction: row-reverse;
}

.message-main {
  max-width: 62%;
}

.message-meta {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 11px;
  color: var(--text-secondary);
}

.message.mine .message-meta {
  justify-content: flex-end;
}

.bubble {
  display: inline-block;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--bg-panel-subtle);
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.message.mine .bubble {
  background: var(--bg-active);
}

.bubble img {
  display: block;
  max-width: 260px;
  border-radius: 6px;
}

.chat-input {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 18px;
  border-top: 1px solid var(--border-line);
}

.chat-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.hint {
  font-size: 12px;
  color: var(--text-placeholder);
}

.chat-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1;
  color: var(--text-secondary);
}

.chat-placeholder p {
  margin: 6px 0 0;
  font-size: 14px;
  color: var(--text-regular);
}

.chat-placeholder span {
  font-size: 12px;
}
</style>
