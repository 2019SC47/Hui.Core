<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as chatApi from '@/api/modules/chat';
import * as storageApi from '@/api/modules/storage';
import ChatBubble from '@/components/ChatBubble.vue';
import { useChatHub } from '@/composables/useChatHub';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { ChatMemberDto, ChatMessageDto, ChatSessionDto } from '@/types/chat';
import { formatChatTime } from '@/utils/format';

/** 老项目 chatList 的时间分隔阈值：首条或相邻消息间隔超过 5 分钟才插入时间条 */
const TIME_SPLIT = 5 * 60 * 1000;
const ROLE_NAMES: Record<string, string> = { owner: '群主', admin: '管理员' };

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const authors = useAuthorStore();
const sessionId = computed(() => route.params.sessionId as string);
const sessions = ref<ChatSessionDto[]>([]);
const messages = ref<ChatMessageDto[]>([]);
const draft = ref('');
const loading = ref(true);
const failed = ref(false);
const loadingMore = ref(false);
const sending = ref(false);
const uploading = ref(false);
const finished = ref(false);
const messageBox = ref<HTMLElement | null>(null);
const imageInput = ref<HTMLInputElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const imageUrls = ref<Record<string, string>>({});
const members = ref<ChatMemberDto[]>([]);
const membersPopup = ref(false);
let pageIndex = 1;

const session = computed(() => sessions.value.find((item) => item.id === sessionId.value));
const title = computed(() => session.value?.name || (session.value?.type === 'private' ? '私聊' : '聊天'));
const isGroup = computed(() => session.value?.type !== 'private');

function isMine(message: ChatMessageDto): boolean {
  return message.senderId === auth.userId;
}

function nameOf(message: ChatMessageDto): string {
  const author = authors.pick(message.senderId);
  return message.senderName || author?.nickname || author?.account || '用户';
}

function avatarOf(message: ChatMessageDto): string {
  return message.senderAvatar || authors.pick(message.senderId)?.avatar || '';
}

/** 自己的头像接口不随消息返回，缺省时用账号首字母 */
function initialOf(message: ChatMessageDto): string {
  const name = isMine(message) ? auth.account : nameOf(message);
  return (name || '?').slice(0, 1).toUpperCase();
}

function showTimeSplit(index: number): boolean {
  if (index === 0) {
    return true;
  }
  const prev = new Date(messages.value[index - 1].createdAt).getTime();
  const current = new Date(messages.value[index].createdAt).getTime();
  return current - prev >= TIME_SPLIT;
}

async function scrollBottom() {
  await nextTick();
  if (messageBox.value) messageBox.value.scrollTop = messageBox.value.scrollHeight;
}

async function hydrateImages(rows: ChatMessageDto[]) {
  const targets = rows.filter((message) =>
    message.messageType === 'image' && message.fileUrl && !imageUrls.value[message.id]);
  await Promise.all(targets.map(async (message) => {
    try {
      const blob = await chatApi.downloadAttachment(sessionId.value, message.id);
      imageUrls.value[message.id] = URL.createObjectURL(blob);
    } catch {
      // 单张图片读取失败不影响文本消息浏览。
    }
  }));
}

function ensureAuthors(rows: ChatMessageDto[]) {
  void authors.ensure(rows.map((message) => message.senderId)).catch(() => undefined);
}

async function loadFirst() {
  loading.value = true;
  failed.value = false;
  try {
    sessions.value = await chatApi.getSessions();
    const result = await chatApi.getMessages(sessionId.value, 1, 30);
    messages.value = [...result.items].reverse();
    pageIndex = 1;
    finished.value = result.items.length >= result.totalCount;
    ensureAuthors(messages.value);
    const latest = messages.value[messages.value.length - 1];
    if (latest && latest.senderId !== auth.userId) {
      void chatApi.markRead(sessionId.value, latest.id).catch(() => undefined);
    }
    void hydrateImages(messages.value);
    await scrollBottom();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  if (loadingMore.value || finished.value) return;
  loadingMore.value = true;
  const box = messageBox.value;
  const prevHeight = box?.scrollHeight ?? 0;
  const prevTop = box?.scrollTop ?? 0;
  try {
    const result = await chatApi.getMessages(sessionId.value, pageIndex + 1, 30);
    const older = [...result.items].reverse();
    messages.value.unshift(...older);
    pageIndex = result.pageIndex;
    finished.value = messages.value.length >= result.totalCount;
    ensureAuthors(older);
    void hydrateImages(older);
    // 顶部插入历史消息会把可视内容往下推，补回高度差才不会跳到底部
    await nextTick();
    if (box) box.scrollTop = prevTop + box.scrollHeight - prevHeight;
  } finally {
    loadingMore.value = false;
  }
}

function onScroll() {
  if ((messageBox.value?.scrollTop ?? 0) <= 10) void loadMore();
}

async function send() {
  const content = draft.value.trim();
  if (!content || sending.value) return;
  sending.value = true;
  try {
    const message = await chatApi.sendText(sessionId.value, content);
    messages.value.push(message);
    draft.value = '';
    await scrollBottom();
  } catch {
    showToast('发送失败');
  } finally {
    sending.value = false;
  }
}

async function sendUpload(event: Event, messageType: 'image' | 'file') {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || uploading.value) return;

  uploading.value = true;
  try {
    const uploaded = await storageApi.uploadFile(file, false);
    const message = await chatApi.sendMedia(sessionId.value, messageType, file.name, uploaded.contentUrl);
    messages.value.push(message);
    if (messageType === 'image') await hydrateImages([message]);
    await scrollBottom();
  } catch {
    showToast('附件发送失败');
  } finally {
    uploading.value = false;
  }
}

async function downloadFile(message: ChatMessageDto) {
  if (!message.fileUrl) return;
  try {
    const blob = await chatApi.downloadAttachment(sessionId.value, message.id);
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = message.content || '附件';
    anchor.click();
    URL.revokeObjectURL(url);
  } catch {
    showToast('下载失败');
  }
}

async function openMembers() {
  membersPopup.value = true;
  if (members.value.length) return;
  members.value = await chatApi.getMembers(sessionId.value).catch(() => []);
}

function openSettings() {
  void router.push({ name: 'chat-settings', params: { sessionId: sessionId.value } });
}

/** 服务端在消息落库后往会话分组推 MessageCreated，自己发的消息也会推回来，按 id 去重 */
function onPushed(message: ChatMessageDto) {
  if (message.sessionId !== sessionId.value) return;
  if (messages.value.some((item) => item.id === message.id)) return;

  const box = messageBox.value;
  const atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  messages.value.push(message);
  ensureAuthors([message]);
  void hydrateImages([message]);
  if (message.senderId !== auth.userId) {
    void chatApi.markRead(sessionId.value, message.id).catch(() => undefined);
  }
  if (atBottom) void scrollBottom();
}

const hub = useChatHub({ onMessage: onPushed });

onMounted(() => {
  void loadFirst();
  void hub.join(sessionId.value);
});
onBeforeUnmount(() => {
  void hub.stop();
  Object.values(imageUrls.value).forEach((url) => URL.revokeObjectURL(url));
});
</script>

<template>
  <div class="chat-detail">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="router.back()">
      <template #right>
        <span class="nav-ops">
          <van-icon name="friends-o" size="20" class="nav-op" @click="openMembers" />
          <van-icon name="ellipsis" size="20" class="nav-op" @click="openSettings" />
        </span>
      </template>
    </van-nav-bar>

    <StateBlock :loading="loading" :error="failed" :empty="false" @retry="loadFirst">
      <div ref="messageBox" class="message-box" @scroll.passive="onScroll">
        <button v-if="!finished" type="button" class="history-hint" :disabled="loadingMore" @click="loadMore">
          {{ loadingMore ? '加载中…' : '查看更早消息' }}
        </button>

        <template v-for="(message, index) in messages" :key="message.id">
          <div v-if="showTimeSplit(index)" class="time-split">{{ formatChatTime(message.createdAt) }}</div>
          <ChatBubble
            :message="message"
            :mine="isMine(message)"
            :show-name="isGroup"
            :name="nameOf(message)"
            :avatar="avatarOf(message)"
            :initial="initialOf(message)"
            :image-url="imageUrls[message.id]"
            @download="downloadFile"
          />
        </template>
      </div>
    </StateBlock>

    <div class="composer">
      <input ref="imageInput" hidden type="file" accept="image/*" @change="sendUpload($event, 'image')" />
      <input ref="fileInput" hidden type="file" @change="sendUpload($event, 'file')" />
      <div class="send-row">
        <button type="button" class="tool-btn" :disabled="uploading" aria-label="发送图片" @click="imageInput?.click()">
          <van-icon name="photo-o" />
        </button>
        <div class="input-shell">
          <van-field
            v-model="draft"
            autosize
            rows="1"
            type="textarea"
            maxlength="1000"
            placeholder="发送消息"
            @keyup.enter.exact.prevent="send"
          />
        </div>
        <button type="button" class="tool-btn" :disabled="uploading" aria-label="发送文件" @click="fileInput?.click()">
          <van-icon name="attach" />
        </button>
        <button type="button" class="send-btn" :disabled="!draft.trim() || sending" @click="send">发送</button>
      </div>
    </div>

    <van-popup v-model:show="membersPopup" position="bottom" round :style="{ maxHeight: '62%' }">
      <div class="members-panel">
        <div class="members-head">
          <b>会话成员</b>
          <span class="members-count">{{ members.length }} 人</span>
        </div>
        <div v-if="members.length" class="member-grid">
          <div v-for="member in members" :key="member.userId" class="member-cell">
            <van-image
              v-if="member.avatar"
              round
              width="36"
              height="36"
              fit="cover"
              :src="member.avatar"
            />
            <span v-else class="member-avatar avatar-fb">{{ (member.name || member.userId).slice(0, 1) }}</span>
            <span class="member-name">{{ member.nickname || member.name || '用户' }}</span>
            <span v-if="ROLE_NAMES[member.role]" class="member-role">{{ ROLE_NAMES[member.role] }}</span>
          </div>
        </div>
        <p v-else class="members-empty">暂无成员信息</p>
      </div>
    </van-popup>
  </div>
</template>

<style scoped>
.chat-detail {
  display: flex;
  height: 100%;
  flex-direction: column;
  background: var(--h5-bg);
}

.nav-ops {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-lg);
}

.nav-op {
  color: var(--h5-text-secondary);
}

.message-box {
  flex: 1;
  min-height: 0;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-md);
  overflow-y: auto;
}

.history-hint {
  display: block;
  margin: 0 auto var(--h5-gap-sm);
  padding: 4px 12px;
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: rgb(24 25 28 / 6%);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

/* 时间分隔：居中细字，两侧留出头像通道 */
.time-split {
  padding: 0 32px var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}

.composer {
  border-top: 1px solid var(--h5-hairline);
  background: var(--h5-card);
  padding-bottom: env(safe-area-inset-bottom);
}

.send-row {
  display: flex;
  align-items: flex-end;
  gap: var(--h5-gap-sm);
  padding: 8px 12px;
}

.tool-btn {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 18px;
}

/* 视觉 32px，热区外扩到 44px，满足规范的可点击区域下限 */
.tool-btn::after,
.send-btn::after {
  content: '';
  position: absolute;
  inset: -6px;
}

.tool-btn:active {
  opacity: 0.7;
}

.input-shell {
  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-fill);
}

.input-shell :deep(.van-field) {
  --van-cell-vertical-padding: 6px;
  --van-cell-horizontal-padding: 12px;

  padding: 0;
  background: transparent;
}

.input-shell :deep(.van-field__body) {
  padding: var(--h5-gap-xs) 12px;
}

.send-btn {
  position: relative;
  flex: none;
  min-width: 60px;
  height: 32px;
  padding: 0 var(--h5-gap-md);
  border: 0;
  border-radius: var(--h5-radius-pill);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 14px;
}

.send-btn:disabled {
  background: var(--h5-border);
  color: var(--h5-text-tertiary);
}

.members-panel {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) calc(var(--h5-gap-lg) + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.members-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: var(--h5-gap-md);
  font-size: 16px;
}

.members-count {
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.member-grid {
  display: flex;
  flex-wrap: wrap;
}

/* 老项目群成员每行五列 */
.member-cell {
  display: flex;
  flex: 0 0 20%;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: var(--h5-gap-sm) 0;
}

.member-avatar {
  width: 36px;
  height: 36px;
  font-size: 15px;
}

.member-name {
  max-width: 90%;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.member-role {
  color: var(--h5-primary);
  font-size: 11px;
  line-height: 14px;
}

.members-empty {
  margin: 0;
  padding: var(--h5-gap-xl) 0;
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}
</style>
