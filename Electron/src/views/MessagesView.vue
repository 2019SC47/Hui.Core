<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { ChatDotRound, Promotion } from '@element-plus/icons-vue';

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
  if (type === 'group') {
    return '群聊';
  }
  if (type === 'room') {
    return '聊天室';
  }
  return '私聊';
}

function previewText(session: ChatSessionDto): string {
  const message = session.lastMessage;
  if (!message) {
    return '暂无消息';
  }
  if (message.messageType === 'image') {
    return '[图片]';
  }
  if (message.messageType === 'file') {
    return '[文件]';
  }
  return message.content ?? '';
}

function isMine(message: ChatMessageDto): boolean {
  return message.senderId === auth.userId;
}

function scrollToBottom() {
  void nextTick(() => scrollRef.value?.setScrollTop(Number.MAX_SAFE_INTEGER));
}

async function selectSession(session: ChatSessionDto) {
  if (chat.activeSessionId === session.id) {
    return;
  }
  await chat.openSession(session.id);
  scrollToBottom();
}

async function sendMessage() {
  const text = draft.value.trim();
  if (!text || chat.sending) {
    return;
  }
  draft.value = '';
  try {
    await chat.sendText(text);
    scrollToBottom();
  } catch {
    draft.value = text;
    ElMessage.error('消息发送失败，请稍后重试');
  }
}

/** Enter 发送，Shift + Enter 换行 */
function handleEnter(event: KeyboardEvent) {
  if (event.shiftKey) {
    return;
  }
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
  <div class="messages">
    <aside class="sessions">
      <div class="sessions-head">
        <el-input v-model="keyword" placeholder="搜索会话" clearable />
        <div class="conn-state">
          <span class="dot" :class="{ on: chat.connected }" />
          {{ chat.connected ? '实时消息已连接' : '实时消息未连接' }}
        </div>
      </div>

      <div class="sessions-body">
        <StateLoading v-if="chat.sessionsLoading" :rows="6" />
        <StateError
          v-else-if="chat.sessionsError"
          :description="chat.sessionsError"
          @retry="chat.loadSessions()"
        />
        <StateEmpty v-else-if="!filteredSessions.length" :description="keyword ? '没有匹配的会话' : '暂无会话'" />
        <ul v-else class="session-list">
          <li v-for="session in filteredSessions" :key="session.id">
            <button
              type="button"
              class="session"
              :class="{ active: session.id === chat.activeSessionId }"
              @click="selectSession(session)"
            >
              <UserAvatar
                :name="session.name ?? sessionTypeLabel(session.type)"
                :avatar="session.avatar"
                :size="36"
                brand
              />
              <div class="session-main">
                <div class="session-top">
                  <span class="session-name ellipsis-1">{{ session.name ?? '未命名会话' }}</span>
                  <span class="session-time">{{ formatRelativeTime(session.lastMessage?.createdAt ?? null) }}</span>
                </div>
                <div class="session-bottom">
                  <span class="session-preview ellipsis-1">{{ previewText(session) }}</span>
                  <el-badge v-if="session.unreadCount" :value="session.unreadCount" :max="99" />
                  <span v-else class="session-type">{{ sessionTypeLabel(session.type) }}</span>
                </div>
              </div>
            </button>
          </li>
        </ul>
      </div>
    </aside>

    <section class="chat">
      <template v-if="chat.activeSession">
        <header class="chat-head">
          <div class="chat-title">
            <h2>{{ chat.activeSession.name ?? '未命名会话' }}</h2>
            <p>
              {{ sessionTypeLabel(chat.activeSession.type) }}
              <template v-if="chat.activeSession.type !== 'private'">
                · {{ chat.activeSession.memberCount }} 人 · 在线 {{ chat.activeSession.onlineCount }}
              </template>
            </p>
          </div>
          <el-button
            text
            :loading="chat.messagesLoading"
            @click="chat.loadMessages(chat.activeSessionId)"
          >
            刷新
          </el-button>
        </header>

        <el-scrollbar ref="scrollRef" class="chat-body">
          <StateLoading v-if="chat.messagesLoading && !chat.activeMessages.length" :rows="6" />
          <StateError
            v-else-if="chat.messagesError"
            :description="chat.messagesError"
            @retry="chat.loadMessages(chat.activeSessionId)"
          />
          <StateEmpty v-else-if="!chat.activeMessages.length" description="还没有消息，打个招呼吧" />
          <ul v-else class="message-list">
            <li
              v-for="message in chat.activeMessages"
              :key="message.id"
              class="message"
              :class="{ mine: isMine(message) }"
            >
              <UserAvatar :name="message.senderName" :avatar="message.senderAvatar" :size="32" />
              <div class="message-main">
                <div class="message-meta">
                  <span>{{ isMine(message) ? '我' : (message.senderName ?? '未知用户') }}</span>
                  <span>{{ formatDateTime(message.createdAt) }}</span>
                </div>
                <div class="bubble">
                  <img v-if="message.messageType === 'image'" :src="message.fileUrl ?? ''" alt="图片消息" />
                  <span v-else-if="message.messageType === 'file'">附件：{{ message.content ?? message.fileUrl }}</span>
                  <span v-else>{{ message.content }}</span>
                </div>
              </div>
            </li>
          </ul>
        </el-scrollbar>

        <footer class="chat-input">
          <el-input
            v-model="draft"
            type="textarea"
            :rows="3"
            resize="none"
            placeholder="输入消息，Enter 发送，Shift + Enter 换行"
            @keydown.enter="handleEnter"
          />
          <div class="chat-actions">
            <span class="hint">图片与文件消息在聊天阶段接入</span>
            <el-button type="primary" :icon="Promotion" :loading="chat.sending" @click="sendMessage">发送</el-button>
          </div>
        </footer>
      </template>

      <div v-else class="chat-placeholder">
        <el-icon :size="38"><ChatDotRound /></el-icon>
        <p>选择左侧会话开始聊天</p>
        <span>新消息会同步到托盘角标与系统通知</span>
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
