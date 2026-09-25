<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showToast } from 'vant';

import * as chatApi from '@/api/modules/chat';
import * as storageApi from '@/api/modules/storage';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import type { ChatMessageDto, ChatSessionDto } from '@/types/chat';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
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
let pageIndex = 1;

const session = computed(() => sessions.value.find((item) => item.id === sessionId.value));
const title = computed(() => session.value?.name || (session.value?.type === 'private' ? '私聊' : '聊天'));

async function scrollBottom() {
  await nextTick();
  if (messageBox.value) messageBox.value.scrollTop = messageBox.value.scrollHeight;
}

async function hydrateImages(rows: ChatMessageDto[]) {
  const targets = rows.filter((message) =>
    message.messageType === 'image' && message.fileUrl && !imageUrls.value[message.id]);
  await Promise.all(targets.map(async (message) => {
    try {
      const blob = await chatApi.downloadAttachment(message.fileUrl!);
      imageUrls.value[message.id] = URL.createObjectURL(blob);
    } catch {
      // 单张图片读取失败不影响文本消息浏览。
    }
  }));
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
  try {
    const result = await chatApi.getMessages(sessionId.value, pageIndex + 1, 30);
    const older = [...result.items].reverse();
    messages.value.unshift(...older);
    pageIndex = result.pageIndex;
    finished.value = messages.value.length >= result.totalCount;
    void hydrateImages(older);
  } finally {
    loadingMore.value = false;
  }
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
    const blob = await chatApi.downloadAttachment(message.fileUrl);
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

onMounted(loadFirst);
onBeforeUnmount(() => {
  Object.values(imageUrls.value).forEach((url) => URL.revokeObjectURL(url));
});
</script>

<template>
  <div class="chat-detail">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="router.back()" />

    <StateBlock :loading="loading" :error="failed" :empty="false" @retry="loadFirst">
      <div ref="messageBox" class="message-box">
        <button v-if="!finished" type="button" class="load-more" :disabled="loadingMore" @click="loadMore">
          {{ loadingMore ? '加载中…' : '查看更早消息' }}
        </button>
        <div
          v-for="message in messages"
          :key="message.id"
          class="message-row"
          :class="{ mine: message.senderId === auth.userId }"
        >
          <div class="message-bubble">
            <span v-if="message.senderId !== auth.userId" class="message-name">{{ message.senderName || '用户' }}</span>
            <img
              v-if="message.messageType === 'image' && imageUrls[message.id]"
              class="message-image"
              :src="imageUrls[message.id]"
              :alt="message.content || '图片'"
            />
            <span v-else-if="message.messageType === 'image'">图片加载中…</span>
            <button v-else-if="message.messageType === 'file'" type="button" class="file-message" @click="downloadFile(message)">
              <van-icon name="description" /> {{ message.content || '附件' }}
            </button>
            <span v-else>{{ message.content }}</span>
          </div>
        </div>
      </div>
    </StateBlock>

    <div class="composer">
      <input ref="imageInput" hidden type="file" accept="image/*" @change="sendUpload($event, 'image')" />
      <input ref="fileInput" hidden type="file" @change="sendUpload($event, 'file')" />
      <van-button size="small" plain :loading="uploading" @click="imageInput?.click()">图片</van-button>
      <van-button size="small" plain :loading="uploading" @click="fileInput?.click()">文件</van-button>
      <van-field v-model="draft" autosize rows="1" type="textarea" maxlength="1000" placeholder="发消息" @keyup.enter.exact.prevent="send" />
      <van-button type="primary" size="small" :loading="sending" :disabled="!draft.trim()" @click="send">发送</van-button>
    </div>
  </div>
</template>

<style scoped>
.chat-detail {
  display: flex;
  height: 100%;
  flex-direction: column;
  background: var(--h5-bg);
}

.message-box {
  height: calc(100vh - 112px);
  padding: var(--h5-gap-md) var(--h5-gap-lg) 20px;
  overflow-y: auto;
}

.load-more {
  display: block;
  margin: 0 auto var(--h5-gap-md);
  padding: 6px 12px;
  border: 0;
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.message-row {
  display: flex;
  margin: var(--h5-gap-sm) 0;
}

.message-row.mine {
  justify-content: flex-end;
}

.message-bubble {
  max-width: 76%;
  padding: 9px 11px;
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
  color: var(--h5-text);
  font-size: 14px;
  line-height: 22px;
  word-break: break-word;
}

/* 自己发出的消息用品牌浅底，全页强调色仍只有粉一个色系 */
.message-row.mine .message-bubble {
  background: var(--h5-primary-soft);
}

.message-name {
  display: block;
  margin-bottom: 3px;
  color: var(--h5-text-tertiary);
  font-size: 11px;
}

.message-image {
  display: block;
  max-width: 220px;
  max-height: 280px;
  border-radius: var(--h5-radius-chip);
  object-fit: contain;
}

.file-message {
  display: inline-flex;
  align-items: center;
  gap: var(--h5-gap-xs);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-text);
  text-align: left;
}

.composer {
  display: flex;
  align-items: flex-end;
  gap: var(--h5-gap-sm);
  min-height: 56px;
  padding: var(--h5-gap-sm) var(--h5-gap-md) calc(var(--h5-gap-sm) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--h5-border);
  background: var(--h5-card);
}

.composer :deep(.van-field) {
  flex: 1;
  padding: 7px 10px;
  border-radius: var(--h5-radius-card);
  background: var(--h5-fill);
}
</style>
