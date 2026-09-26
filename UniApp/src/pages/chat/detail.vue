<template>
  <view class="detail">
    <view class="detail__bar">
      <text class="detail__title hui-ellipsis">{{ title || '会话' }}</text>
      <view class="detail__more" hover-class="hui-press" @tap="toMembers">
        <text class="detail__more-text">成员</text>
        <view class="hui-icon is-sm hui-icon--more" />
      </view>
    </view>

    <state-block :state="state" :error-text="errorText" empty-text="还没有消息" empty-hint="在下方输入内容，发送第一条消息" @retry="loadFirst">
      <scroll-view class="messages" scroll-y :scroll-top="scrollTop" @scroll="onScroll">
        <view v-if="!finished" class="messages__more" hover-class="hui-press" @tap="loadOlder">
          <text class="messages__more-text">{{ loadingMore ? '加载中…' : '查看更早消息' }}</text>
        </view>
        <template v-for="(message, index) in messages" :key="message.id">
          <time-split
            v-if="index === 0 || dayOf(messages[index - 1].createdAt) !== dayOf(message.createdAt)"
            :label="dayOf(message.createdAt)"
          />
          <view class="message" :class="{ 'message--mine': message.senderId === userId }">
            <view class="message__bubble">
              <text v-if="message.senderId !== userId" class="message__sender">{{ message.senderName || '用户' }}</text>
              <text class="message__text">{{ message.messageType === 'text' ? message.content : message.messageType === 'image' ? '[图片]' : '[文件]' }}</text>
            </view>
          </view>
        </template>
      </scroll-view>
    </state-block>

    <view class="composer">
      <textarea
        v-model="draft"
        class="composer__input"
        auto-height
        maxlength="1000"
        placeholder="发消息"
        placeholder-class="composer__placeholder"
      />
      <button class="composer__send" :disabled="sending || !draft.trim()" hover-class="hui-press-dark" @tap="send">
        <view class="hui-icon composer__send-icon hui-icon--send is-inverse" />
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref } from 'vue';
import { onHide, onLoad, onReady, onShow, onUnload } from '@dcloudio/uni-app';
import { listMessages, markRead, sendText, type ChatMessage } from '@/api/chat';
import { useChatHub } from '@/composables/use-chat-hub';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { formatTime } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';

const sessionId = ref('');
const title = ref('');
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

const instance = getCurrentInstance();
/** scroll-view 视口高度，用于判断是否贴底；小程序滚动事件只给内容高度和 scrollTop。 */
let viewportHeight = 0;
const atBottom = ref(true);

/**
 * 服务端消息时间是 UTC，按设备时区取本地日期，避免跨零点时分组错位。
 */
function dayOf(value: string): string {
  return formatTime(value).slice(0, 10);
}

function measureViewport(): void {
  uni
    .createSelectorQuery()
    .in(instance)
    .select('.messages')
    .boundingClientRect((rect) => {
      const height = Array.isArray(rect) ? rect[0]?.height : rect?.height;
      if (height) {
        viewportHeight = height;
      }
    })
    .exec();
}

function onScroll(event: { detail: { scrollTop: number; scrollHeight: number } }): void {
  const { scrollTop: top, scrollHeight } = event.detail;
  atBottom.value = scrollHeight - top - viewportHeight < 120;
}

async function scrollBottom(): Promise<void> {
  await nextTick();
  scrollTop.value += 999999;
  atBottom.value = true;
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

function toMembers(): void {
  const query = `sessionId=${sessionId.value}${title.value ? `&name=${encodeURIComponent(title.value)}` : ''}`;
  navigateTo(`/pages/chat/members?${query}`);
}

/**
 * 服务端在消息落库后往会话分组推 MessageCreated，自己发的消息也会推回来：
 * 按 id 去重、非本人消息补 markRead、只有贴底时才跟随滚动。
 */
function onPushed(message: ChatMessage): void {
  if (message.sessionId !== sessionId.value) return;
  if (messages.value.some((item) => item.id === message.id)) return;

  const shouldFollow = atBottom.value;
  messages.value.push(message);
  totalCount.value += 1;
  finished.value = messages.value.length >= totalCount.value;
  if (state.value === 'empty') state.value = 'ready';
  if (message.senderId !== userId.value) {
    void markRead(sessionId.value, message.id).catch(() => undefined);
  }
  if (shouldFollow) void scrollBottom();
}

const hub = useChatHub({ onMessage: onPushed });

onLoad((options) => {
  if (!requireLogin()) return;
  sessionId.value = options?.sessionId ?? '';
  title.value = options?.name ? decodeURIComponent(options.name) : '';
  if (!sessionId.value) {
    showToast('会话不存在');
    state.value = 'error';
    return;
  }
  void loadFirst();
});

// onLoad 与首次 onShow 都会走，入组统一放这里，从成员页返回时也会重新入组
onShow(() => {
  if (sessionId.value) void hub.join(sessionId.value);
});

onReady(() => {
  measureViewport();
});

// 断开支链：会话不可见时不占用推送组，也不与列表页叠连接
onHide(() => {
  void hub.stop();
});

onUnload(() => {
  void hub.stop();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  padding-bottom: calc(#{$hui-tap-height} + #{$hui-spacing-sm} * 2 + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: $hui-header-height;
    padding: 0 $hui-gap-page-x;
    background: $hui-bg-color;
    border-bottom: $hui-hairline;
  }

  &__title {
    flex: 1;
    min-width: 0;
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__more {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-shrink: 0;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;
  }

  &__more-text {
    margin-right: $hui-spacing-xs;
  }
}

.messages {
  height: calc(
    100vh - #{$hui-header-height} - #{$hui-tap-height} - #{$hui-spacing-sm} * 2 - env(safe-area-inset-bottom)
  );
  padding: $hui-spacing-sm 0;
  box-sizing: border-box;

  &__more {
    display: flex;
    justify-content: center;
    padding: $hui-spacing-xs 0 $hui-spacing-sm;

    &-text {
      padding: $hui-spacing-xs $hui-spacing-base;
      font-size: $hui-font-size-xs;
      color: $hui-color-primary-text;
      background: $hui-bg-color;
      border: $hui-hairline;
      border-radius: $hui-radius-pill;
    }
  }
}

.message {
  display: flex;
  margin: $hui-spacing-sm $hui-gap-page-x 0;

  &--mine {
    justify-content: flex-end;
  }

  &__bubble {
    max-width: 76%;
    padding: $hui-spacing-sm $hui-spacing-base;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-lg;
  }

  &--mine &__bubble {
    background: $hui-color-primary;
    border-color: $hui-color-primary;
  }

  &__sender {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__text {
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    word-break: break-all;
  }

  &--mine &__text {
    color: $hui-text-color-inverse;
  }
}

.composer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  align-items: flex-end;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__input {
    flex: 1;
    min-height: $hui-tap-height;
    max-height: 320rpx;
    padding: $hui-spacing-sm $hui-spacing-base;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-pill;
    box-sizing: border-box;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__send {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin: 0 0 0 $hui-spacing-sm;
    padding: 0;
    background: $hui-color-primary;
    border-radius: 50%;

    &::after {
      border: none;
    }

    &[disabled] {
      background: $hui-color-primary-border;
    }
  }
}
</style>
