<template>
  <view class="detail">
    <view class="detail__bar">
      <text class="detail__title hui-ellipsis">{{ title || '会话' }}</text>
      <view class="detail__more" hover-class="hui-press" @tap="toSettings">
        <text class="detail__more-text">设置</text>
        <view class="hui-icon is-sm hui-icon--setting" />
      </view>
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
          <view v-if="message.messageType === 'recalled'" class="recalled">
            <text class="recalled__text">{{ messagePreviewText(message) }}</text>
          </view>
          <view v-else class="message" :class="{ 'message--mine': message.senderId === userId }">
            <view
              class="message__bubble"
              :class="{ 'message__bubble--bare': isRenderedImage(message) }"
              @longpress="onMessageLongPress(message)"
            >
              <text v-if="message.senderId !== userId" class="message__sender">{{ message.senderName || '用户' }}</text>
              <image
                v-if="isRenderedImage(message)"
                class="message__image"
                :src="imageUrls[message.id]"
                mode="widthFix"
                @tap="previewImage(message)"
              />
              <view
                v-else-if="message.messageType === 'file'"
                class="message__file"
                hover-class="hui-press"
                @tap="openFile(message)"
              >
                <view class="hui-icon is-sm message__file-icon hui-icon--doc" />
                <text class="message__file-name">{{ message.content || '附件' }}</text>
              </view>
              <view
                v-else-if="message.messageType === 'voice'"
                class="message__voice"
                :style="{ minWidth: voiceWidth(message) }"
                hover-class="hui-press"
                @tap="playVoice(message)"
              >
                <view
                  class="hui-icon is-sm message__voice-icon"
                  :class="playingId === message.id ? 'hui-icon--pause' : 'hui-icon--play'"
                />
                <text class="message__voice-duration">{{ formatDuration(message.durationSeconds || 0) }}</text>
              </view>
              <text v-else class="message__text">{{ message.messageType === 'image' ? '[图片]' : message.content }}</text>
            </view>
          </view>
        </template>
        <view v-if="uploading" class="message message--mine">
          <view class="message__bubble">
            <text class="message__text">上传中…</text>
          </view>
        </view>
      </scroll-view>
    </state-block>

    <view v-if="recording" class="recording">
      <text class="recording__text">录音中 {{ formatDuration(elapsedSeconds) }} · 点按结束并发送</text>
    </view>

    <view class="composer">
      <view class="composer__attach" hover-class="hui-press" @tap="toggleRecord">
        <view class="hui-icon is-sm" :class="recording ? 'hui-icon--close' : 'hui-icon--audio'" />
      </view>
      <view class="composer__attach" hover-class="hui-press" @tap="openAttach">
        <view class="hui-icon is-sm hui-icon--plus" />
      </view>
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
import {
  downloadAttachment,
  listMessages,
  markRead,
  recallMessage,
  sendMedia,
  sendText,
  sendVoice,
  type ChatMessage,
} from '@/api/chat';
import { uploadPrivateFile } from '@/api/storage';
import { chooseFiles } from '@/platform';
import { useChatHub } from '@/composables/use-chat-hub';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { canRecall, messagePreviewText, toDurationSeconds } from '@/utils/chat-message';
import { navigateTo } from '@/utils/navigate';
import { formatDuration, formatTime } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';
import { chooseImage } from '@/utils/upload';

/** 大小上限按移动端流量取的经验值，远低于 Storage 210MB 请求限制。 */
const IMAGE_MAX_SIZE = 10 * 1024 * 1024;
const FILE_MAX_SIZE = 50 * 1024 * 1024;

const sessionId = ref('');
const title = ref('');
const messages = ref<ChatMessage[]>([]);
const state = ref<'loading' | 'ready' | 'empty' | 'error'>('loading');
const errorText = ref('加载失败');
const draft = ref('');
const sending = ref(false);
const uploading = ref(false);
const loadingMore = ref(false);
const finished = ref(false);
const totalCount = ref(0);
const pageIndex = ref(1);
const scrollTop = ref(0);
const userId = computed(() => currentUserId());

/** 私有附件无法直连展示，取回后的平台本地路径（H5 为 blob 地址，小程序为临时文件）。 */
const imageUrls = ref<Record<string, string>>({});

/** 语音同样经代理下载后缓存本地路径，点开才取，避免整屏预下载。 */
const voiceUrls = ref<Record<string, string>>({});
const playingId = ref('');

const recording = ref(false);
const elapsedSeconds = ref(0);
let recordStart = 0;
let recordTimer: ReturnType<typeof setInterval> | null = null;

function isRenderedImage(message: ChatMessage): boolean {
  return message.messageType === 'image' && Boolean(imageUrls.value[message.id]);
}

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

/** 图片消息经 Chat 受权代理取回本地路径后才能渲染，单张失败不影响其余消息浏览。 */
async function hydrateImages(rows: ChatMessage[]): Promise<void> {
  const targets = rows.filter(
    (message) => message.messageType === 'image' && message.fileUrl && !imageUrls.value[message.id]
  );
  await Promise.all(
    targets.map(async (message) => {
      try {
        imageUrls.value[message.id] = await downloadAttachment(message.sessionId, message.id);
      } catch {
        // 保留 [图片] 占位即可，不弹错打断会话
      }
    })
  );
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
    void hydrateImages(messages.value);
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
    const older = [...result.items].reverse();
    messages.value.unshift(...older);
    pageIndex.value = result.pageIndex;
    totalCount.value = result.totalCount;
    finished.value = messages.value.length >= result.totalCount;
    void hydrateImages(older);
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

/** 置顶 / 免打扰 / 隐藏走独立设置页，与会话列表页的 H5 语义对齐。 */
function toSettings(): void {
  const query = `sessionId=${sessionId.value}${title.value ? `&name=${encodeURIComponent(title.value)}` : ''}`;
  navigateTo(`/pages/chat/settings?${query}`);
}

function openAttach(): void {
  uni.showActionSheet({
    itemList: ['发送图片', '发送文件'],
    success: (res) => {
      void pickAndSend(res.tapIndex === 0 ? 'image' : 'file');
    },
  });
}

/** H5 的 blob 路径查不到大小，查询失败按 0 放行，交由大小上限只在小程序端生效。 */
function fileSizeOf(filePath: string): Promise<number> {
  return new Promise((resolve) => {
    uni.getFileInfo({
      filePath,
      success: (res) => resolve(res.size ?? 0),
      fail: () => resolve(0),
    });
  });
}

function isCancelError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /cancel|取消|未选择/i.test(message);
}

async function pickAndSend(kind: 'image' | 'file'): Promise<void> {
  if (uploading.value) return;
  uploading.value = true;
  try {
    let filePath = '';
    let fileName = '';
    if (kind === 'image') {
      const [path] = await chooseImage(1);
      filePath = path ?? '';
      fileName = '图片';
      if (filePath && (await fileSizeOf(filePath)) > IMAGE_MAX_SIZE) {
        showToast('图片超过 10MB');
        return;
      }
    } else {
      const [file] = await chooseFiles(1);
      filePath = file?.path ?? '';
      fileName = file?.name || '附件';
      if (!filePath) return;
      if (file.size > FILE_MAX_SIZE) {
        showToast('文件超过 50MB');
        return;
      }
    }

    const uploaded = await uploadPrivateFile(filePath);
    const message = await sendMedia(sessionId.value, kind, uploaded.contentUrl, fileName);
    if (!messages.value.some((item) => item.id === message.id)) {
      messages.value.push(message);
      totalCount.value += 1;
      finished.value = messages.value.length >= totalCount.value;
      if (state.value === 'empty') state.value = 'ready';
    }
    if (kind === 'image') await hydrateImages([message]);
    await scrollBottom();
  } catch (error) {
    if (!isCancelError(error)) toastError(error, '附件发送失败');
  } finally {
    uploading.value = false;
  }
}

function previewImage(message: ChatMessage): void {
  const url = imageUrls.value[message.id];
  if (url) uni.previewImage({ urls: [url] });
}

/** 附件同样经 Chat 受权代理取回：H5 交给浏览器下载，小程序用系统文档预览。 */
async function openFile(message: ChatMessage): Promise<void> {
  if (!message.fileUrl) return;
  uni.showLoading({ title: '下载中', mask: true });
  try {
    const filePath = await downloadAttachment(message.sessionId, message.id);
    uni.hideLoading();
    // #ifdef H5
    const link = document.createElement('a');
    link.href = filePath;
    link.download = message.content || '附件';
    link.click();
    // #endif

    // #ifndef H5
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => {
        showToast('已保存到本地，该平台不支持预览此类型文件');
      },
    });
    // #endif
  } catch (error) {
    uni.hideLoading();
    toastError(error, '下载失败');
  }
}

/** 语音时长越久气泡越宽，与主流 IM 观感一致；用 px 而非 rpx，避开 H5 内联样式单位换算差异。 */
function voiceWidth(message: ChatMessage): string {
  const seconds = message.durationSeconds ?? 1;
  return `${Math.round(Math.max(96, Math.min(220, 96 + seconds * 6)))}px`;
}

let voice: UniNamespace.InnerAudioContext | null = null;
/** 单例音频上下文：H5 内部是 HTMLAudioElement，小程序是原生音频；同一时刻只播一条。 */
function ensureVoice(): UniNamespace.InnerAudioContext {
  if (!voice) {
    voice = uni.createInnerAudioContext();
    voice.onEnded(() => {
      playingId.value = '';
    });
    voice.onError(() => {
      playingId.value = '';
    });
  }
  return voice;
}

/**
 * 播放 / 暂停语音：附件经 Chat 受权代理取回本地临时文件后交给音频上下文，
 * 不直连 fileUrl（私有条目非上传者必 403）。再次点同一条即停止。
 */
async function playVoice(message: ChatMessage): Promise<void> {
  if (playingId.value === message.id) {
    voice?.stop();
    playingId.value = '';
    return;
  }
  voice?.stop();
  playingId.value = message.id;
  try {
    let src = voiceUrls.value[message.id];
    if (!src) {
      src = await downloadAttachment(message.sessionId, message.id);
      voiceUrls.value[message.id] = src;
    }
    const context = ensureVoice();
    context.src = src;
    context.play();
  } catch (error) {
    playingId.value = '';
    toastError(error, '语音播放失败');
  }
}

/** 撤回入口只用「本人发送且未撤回」判定，是否超 2 分钟交给服务端裁决。 */
function onMessageLongPress(message: ChatMessage): void {
  if (!canRecall(message, userId.value)) return;
  uni.showActionSheet({
    itemList: ['撤回'],
    success: (res) => {
      if (res.tapIndex === 0) void doRecall(message);
    },
  });
}

async function doRecall(message: ChatMessage): Promise<void> {
  try {
    const recalled = await recallMessage(message.sessionId, message.id);
    applyRecall(recalled);
  } catch (error) {
    // 超时、非本人等在服务端判定，这里直接透出业务文案
    toastError(error, '撤回失败');
  }
}

/** 就地替换成撤回态，不重拉整页历史；清掉本地图片/语音缓存并停止该条播放。 */
function applyRecall(recalled: ChatMessage): void {
  const index = messages.value.findIndex((item) => item.id === recalled.id);
  if (index === -1) return;
  if (playingId.value === recalled.id) {
    voice?.stop();
    playingId.value = '';
  }
  delete imageUrls.value[recalled.id];
  delete voiceUrls.value[recalled.id];
  messages.value.splice(index, 1, recalled);
}

function stopRecordTimer(): void {
  if (recordTimer) {
    clearInterval(recordTimer);
    recordTimer = null;
  }
}

async function uploadAndSendVoice(filePath: string, ms: number): Promise<void> {
  uploading.value = true;
  try {
    const uploaded = await uploadPrivateFile(filePath);
    const message = await sendVoice(sessionId.value, uploaded.contentUrl, toDurationSeconds(ms));
    if (!messages.value.some((item) => item.id === message.id)) {
      messages.value.push(message);
      totalCount.value += 1;
      finished.value = messages.value.length >= totalCount.value;
      if (state.value === 'empty') state.value = 'ready';
    }
    await scrollBottom();
  } catch (error) {
    if (!isCancelError(error)) toastError(error, '语音发送失败');
  } finally {
    uploading.value = false;
  }
}

async function finishRecord(): Promise<void> {
  if (!recording.value) return;
  stopRecordTimer();
  const startedMs = Date.now() - recordStart;
  recording.value = false;

  let capture: { path: string; ms: number } = { path: '', ms: 0 };
  // #ifndef H5
  capture = await stopMpRecord();
  // #endif
  // #ifdef H5
  capture = await stopH5Record();
  // #endif

  if (!capture.path) return;
  // 不足 1 秒按误触处理；服务端要求时长 >0，toDurationSeconds 已保证至少 1 秒。
  if (startedMs < 800) {
    showToast('说话时间太短');
    return;
  }
  await uploadAndSendVoice(capture.path, capture.ms || startedMs);
}

function toggleRecord(): void {
  if (recording.value) {
    void finishRecord();
    return;
  }
  recordStart = Date.now();
  elapsedSeconds.value = 0;
  recordTimer = setInterval(() => {
    elapsedSeconds.value = Math.floor((Date.now() - recordStart) / 1000);
  }, 500);
  recording.value = true;

  // #ifndef H5
  startMpRecord();
  // #endif
  // #ifdef H5
  startH5Record().catch((error: unknown) => {
    stopRecordTimer();
    recording.value = false;
    toastError(error, '无法开始录音');
  });
  // #endif
}

// #ifndef H5
let mpRecordStop: ((result: { path: string; ms: number }) => void) | null = null;
const mpRecorder = uni.getRecorderManager();
mpRecorder.onStop((result: { tempFilePath?: string; duration?: number }) => {
  const finish = mpRecordStop;
  mpRecordStop = null;
  if (finish) {
    finish({
      path: String(result?.tempFilePath ?? ''),
      ms: Number(result?.duration) || Date.now() - recordStart,
    });
  }
});
mpRecorder.onError(() => {
  const finish = mpRecordStop;
  mpRecordStop = null;
  finish?.({ path: '', ms: 0 });
  recording.value = false;
  stopRecordTimer();
});

function startMpRecord(): void {
  mpRecorder.start({ format: 'mp3', sampleRate: 16000, numberOfChannels: 1 });
}

function stopMpRecord(): Promise<{ path: string; ms: number }> {
  return new Promise((resolve) => {
    mpRecordStop = resolve;
    mpRecorder.stop();
  });
}
// #endif

// #ifdef H5
let h5Recorder: MediaRecorder | null = null;
let h5Chunks: Blob[] = [];
let h5StopResolve: ((result: { path: string; ms: number }) => void) | null = null;
const h5BlobUrls: string[] = [];

function startH5Record(): Promise<void> {
  return navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((stream) => {
      h5Chunks = [];
      h5Recorder = new MediaRecorder(stream);
      h5Recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data.size > 0) h5Chunks.push(event.data);
      };
      h5Recorder.onstop = () => {
        const blob = new Blob(h5Chunks, { type: h5Recorder?.mimeType || 'audio/webm' });
        const path = URL.createObjectURL(blob);
        h5BlobUrls.push(path);
        stream.getTracks().forEach((track) => track.stop());
        const finish = h5StopResolve;
        h5StopResolve = null;
        finish?.({ path, ms: Date.now() - recordStart });
      };
      h5Recorder.start();
    });
}

function stopH5Record(): Promise<{ path: string; ms: number }> {
  return new Promise((resolve) => {
    if (!h5Recorder || h5Recorder.state === 'inactive') {
      resolve({ path: '', ms: 0 });
      return;
    }
    h5StopResolve = resolve;
    h5Recorder.stop();
  });
}
// #endif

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
  void hydrateImages([message]);
  if (message.senderId !== userId.value) {
    void markRead(sessionId.value, message.id).catch(() => undefined);
  }
  if (shouldFollow) void scrollBottom();
}

/**
 * 服务端撤回成功后向会话分组推 MessageRecalled（载荷是撤回后的完整 DTO），
 * 与本地 doRecall 走同一个 applyRecall 就地收敛，非 H5 端没有实时通道时靠下次进页 HTTP 拉取。
 */
function onRecalledPushed(message: ChatMessage): void {
  if (message.sessionId !== sessionId.value) return;
  applyRecall(message);
}

const hub = useChatHub({ onMessage: onPushed, onMessageRecalled: onRecalledPushed });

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
  stopRecordTimer();
  voice?.destroy();
  voice = null;
  // #ifdef H5
  Object.values(imageUrls.value).forEach((url) => URL.revokeObjectURL(url));
  h5BlobUrls.forEach((url) => URL.revokeObjectURL(url));
  // #endif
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

  &__bubble--bare {
    padding: 0;
    overflow: hidden;
  }

  &__bubble--bare &__sender {
    padding: $hui-spacing-sm $hui-spacing-base 0;
  }

  &__image {
    display: block;
    width: 320rpx;
    max-width: 100%;
  }

  &__file {
    display: flex;
    align-items: center;
    max-width: 440rpx;
  }

  &__file-icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__file-name {
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
    word-break: break-all;
  }

  &--mine &__file-name {
    color: $hui-text-color-inverse;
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

  &__attach {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-tap-height;
    height: $hui-tap-height;
    margin-right: $hui-spacing-xs;
    background: $hui-bg-color-page;
    border: $hui-hairline;
    border-radius: 50%;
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

.message__voice {
  display: flex;
  align-items: center;
  min-width: 96px;

  &-icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &-duration {
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }
}

.message--mine .message__voice-duration {
  color: $hui-text-color-inverse;
}

.recalled {
  display: flex;
  justify-content: center;
  margin: $hui-spacing-sm $hui-gap-page-x 0;

  &__text {
    padding: 4rpx $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
    background: rgba(0, 0, 0, 0.04);
    border-radius: $hui-radius-pill;
  }
}

.recording {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(#{$hui-tap-height} + #{$hui-spacing-sm} * 2 + env(safe-area-inset-bottom));
  z-index: 21;
  display: flex;
  justify-content: center;
  padding: $hui-spacing-xs 0;

  &__text {
    padding: $hui-spacing-xs $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: rgba(0, 0, 0, 0.7);
    border-radius: $hui-radius-pill;
  }
}
</style>
