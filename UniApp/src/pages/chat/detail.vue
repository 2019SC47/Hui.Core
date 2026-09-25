<template>
  <view class="detail">
    <state-block :state="state" :error-text="errorText" empty-text="还没有消息" @retry="loadFirst">
      <scroll-view class="messages" scroll-y :scroll-top="scrollTop">
        <view v-if="!finished" class="messages__more" @tap="loadOlder">{{ loadingMore ? '加载中…' : '查看更早消息' }}</view>
        <view v-for="message in messages" :key="message.id" class="message" :class="{ 'message--mine': message.senderId === userId }">
          <view class="message__bubble">
            <text v-if="message.senderId !== userId" class="message__sender">{{ message.senderName || '用户' }}</text>
            <text>{{ message.messageType === 'text' ? message.content : message.messageType === 'image' ? '[图片]' : '[文件]' }}</text>
          </view>
        </view>
      </scroll-view>
    </state-block>

    <view class="composer">
      <textarea v-model="draft" class="composer__input" auto-height maxlength="1000" placeholder="发消息" />
      <button class="composer__send" :disabled="sending || !draft.trim()" @tap="send">发送</button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { listMessages, markRead, sendText, type ChatMessage } from '@/api/chat';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { showToast, toastError } from '@/utils/ui';

const sessionId = ref('');
const messages = ref<ChatMessage[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const draft = ref('');
const sending = ref(false);
const loadingMore = ref(false);
const finished = ref(false);
const totalCount = ref(0);
const pageIndex = ref(1);
const scrollTop = ref(0);
const userId = computed(() => currentUserId());

async function scrollBottom(): Promise<void> {
  await nextTick();
  scrollTop.value += 999999;
}

async function loadFirst(): Promise<void> {
  state.value = 'loading';
  try {
    const result = await listMessages(sessionId.value, 1, 30);
    messages.value = [...result.items].reverse();
    totalCount.value = result.totalCount;
    pageIndex.value = 1;
    finished.value = messages.value.length >= result.totalCount;
    state.value = messages.value.length ? 'ready' : 'empty';
    const latest = messages.value[messages.value.length - 1];
    if (latest && latest.senderId !== userId.value) void markRead(sessionId.value, latest.id).catch(() => undefined);
    await scrollBottom();
  } catch (error) {
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

async function loadOlder(): Promise<void> {
  if (loadingMore.value || finished.value) return;
  loadingMore.value = true;
  try {
    const result = await listMessages(sessionId.value, pageIndex.value + 1, 30);
    messages.value.unshift(...[...result.items].reverse());
    pageIndex.value = result.pageIndex;
    totalCount.value = result.totalCount;
    finished.value = messages.value.length >= result.totalCount;
  } catch (error) {
    toastError(error, '加载失败');
  } finally {
    loadingMore.value = false;
  }
}

async function send(): Promise<void> {
  const content = draft.value.trim();
  if (!content || sending.value) return;
  sending.value = true;
  try {
    const message = await sendText(sessionId.value, content);
    messages.value.push(message);
    totalCount.value += 1;
    state.value = 'ready';
    draft.value = '';
    await scrollBottom();
  } catch (error) {
    toastError(error, '发送失败');
  } finally {
    sending.value = false;
  }
}

onLoad((options) => {
  if (!requireLogin()) return;
  sessionId.value = options?.sessionId ?? '';
  if (!sessionId.value) {
    showToast('会话不存在');
    state.value = 'error';
    return;
  }
  void loadFirst();
});
</script>

<style lang="scss" scoped>
.detail { min-height: 100vh; padding-bottom: calc(116rpx + env(safe-area-inset-bottom)); background: $hui-bg-color-page; }
.messages { height: calc(100vh - 116rpx - env(safe-area-inset-bottom)); padding: 16rpx $hui-spacing-base; box-sizing: border-box; }
.messages__more { padding: 12rpx 0 20rpx; text-align: center; font-size: 22rpx; color: $hui-text-color-placeholder; }
.message { display: flex; margin: 16rpx 0; }
.message--mine { justify-content: flex-end; }
.message__bubble { max-width: 76%; padding: 16rpx 20rpx; border-radius: $hui-radius-sm; background: $hui-bg-color; font-size: $hui-font-size-base; line-height: 1.5; color: $hui-text-color; word-break: break-all; }
.message--mine .message__bubble { background: #dceaff; }
.message__sender { display: block; margin-bottom: 6rpx; font-size: 20rpx; color: $hui-text-color-placeholder; }
.composer { position: fixed; left: 0; right: 0; bottom: 0; display: flex; align-items: flex-end; gap: 12rpx; padding: 12rpx $hui-spacing-base calc(12rpx + env(safe-area-inset-bottom)); border-top: 2rpx solid $hui-border-color; background: $hui-bg-color; }
.composer__input { flex: 1; min-height: 64rpx; max-height: 180rpx; padding: 12rpx 16rpx; border-radius: $hui-radius-sm; background: $hui-bg-color-page; font-size: $hui-font-size-base; box-sizing: border-box; }
.composer__send { width: 112rpx; height: 64rpx; margin: 0; padding: 0; border-radius: $hui-radius-sm; background: $hui-color-primary; color: #fff; font-size: $hui-font-size-sm; line-height: 64rpx; }
.composer__send[disabled] { opacity: .5; }
</style>
