<template>
  <view class="detail">
    <view class="detail__bar">
      <text class="detail__title hui-ellipsis">{{ title || '会话' }}</text>
      <view class="detail__more" hover-class="hui-press" @tap="openFilter">
        <text class="detail__more-text">筛选</text>
        <view class="hui-icon is-sm hui-icon--filter" />
      </view>
      <view class="detail__more" hover-class="hui-press" @tap="toSettings">
        <text class="detail__more-text">设置</text>
        <view class="hui-icon is-sm hui-icon--setting" />
      </view>
      <view class="detail__more" hover-class="hui-press" @tap="toMembers">
        <text class="detail__more-text">成员</text>
        <view class="hui-icon is-sm hui-icon--more" />
      </view>
    </view>

    <view v-if="filterHint" class="filter-hint">
      <text class="filter-hint__text hui-ellipsis">当前筛选：{{ filterHint }} · {{ totalCount }} 条</text>
      <view class="filter-hint__clear" hover-class="hui-press" @tap="resetFilter">
        <text class="filter-hint__clear-text">清除</text>
      </view>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      :empty-text="filterHint ? '没有符合条件的消息' : '还没有消息'"
      :empty-hint="filterHint ? '调整筛选条件试试，或清除筛选查看全部消息' : '在下方输入内容，发送第一条消息'"
      @retry="loadFirst"
    >
      <scroll-view
        class="messages"
        :class="{ 'messages--filtered': Boolean(filterHint), 'messages--quoted': Boolean(quoteId) }"
        scroll-y
        :scroll-top="scrollTop"
        @scroll="onScroll"
      >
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
              <!-- AI 标识用文字而非仅配色，明暗与色盲场景都能读出；模型码只做辅助 -->
              <text v-if="message.isAiGenerated" class="message__ai">{{ aiTagText(message) }}</text>
              <text v-if="message.senderId !== userId" class="message__sender">{{ message.senderName || '用户' }}</text>
              <view v-if="message.replyMessageId" class="message__quote">
                <text class="message__quote-text">{{ inlineQuoteLineOf(message) || quoteLineOf(findLoadedMessage(message.replyMessageId)) }}</text>
              </view>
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
          <view
            v-if="message.id === aiRetrySourceId"
            class="ai-retry"
            hover-class="hui-press"
            @tap="retryAi(message)"
          >
            <text class="ai-retry__text">{{ aiRetrying ? '正在重新生成…' : 'AI 回复失败，点此重试' }}</text>
          </view>
        </template>
        <view v-if="uploading" class="message message--mine">
          <view class="message__bubble">
            <text class="message__text">上传中…</text>
          </view>
        </view>
      </scroll-view>
    </state-block>

    <view v-if="recording" class="recording" :class="{ 'recording--quoted': Boolean(quoteId) }">
      <text class="recording__text">录音中 {{ formatDuration(elapsedSeconds) }} · 点按结束并发送</text>
    </view>

    <view class="composer">
      <view v-if="quoteId" class="quote-bar">
        <text class="quote-bar__text hui-ellipsis">{{ quoteBarText }}</text>
        <view class="quote-bar__close" hover-class="hui-press" @tap="cancelQuote">
          <view class="hui-icon is-sm hui-icon--close" />
        </view>
      </view>
      <view class="composer__row">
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

    <view v-if="filterOpen" class="sheet">
      <view class="sheet__scrim" @tap="closeFilter" />
      <view class="sheet__panel">
        <text class="sheet__title">筛选消息</text>
        <text class="sheet__hint">按消息时间筛选，所选日期包含首尾当天；条件为空即不筛选。</text>

        <text class="sheet__label">消息类型</text>
        <view class="sheet__chips">
          <view
            v-for="option in messageTypeFilterOptions"
            :key="option.value || 'all'"
            class="hui-chip is-pill sheet__chip"
            :class="{ 'is-on': draftType === option.value }"
            hover-class="hui-press"
            @tap="draftType = option.value"
          >
            {{ option.label }}
          </view>
        </view>

        <text class="sheet__label">时间范围</text>
        <picker mode="date" :value="draftFrom" @change="onDraftFromChange">
          <view class="sheet__row" hover-class="hui-press">
            <text class="sheet__row-label">开始日期</text>
            <text class="sheet__row-value" :class="{ 'sheet__row-value--empty': !draftFrom }">{{ draftFrom || '不限' }}</text>
            <view class="hui-icon is-sm sheet__row-arrow hui-icon--chevron-right" />
          </view>
        </picker>
        <picker mode="date" :value="draftTo" @change="onDraftToChange">
          <view class="sheet__row" hover-class="hui-press">
            <text class="sheet__row-label">结束日期</text>
            <text class="sheet__row-value" :class="{ 'sheet__row-value--empty': !draftTo }">{{ draftTo || '不限' }}</text>
            <view class="hui-icon is-sm sheet__row-arrow hui-icon--chevron-right" />
          </view>
        </picker>
        <view class="sheet__row sheet__row--clear" hover-class="hui-press" @tap="clearDraftDates">
          <text class="sheet__row-label">日期</text>
          <text class="sheet__row-value sheet__row-value--empty">清除日期</text>
        </view>

        <view class="sheet__foot">
          <view class="sheet__ghost" hover-class="hui-press" @tap="resetFilter">重置</view>
          <view class="sheet__ghost sheet__ghost--strong" hover-class="hui-press" @tap="applyFilter">确定</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref } from 'vue';
import { onHide, onLoad, onReady, onShow, onUnload } from '@dcloudio/uni-app';
import {
  downloadAttachment,
  getAiState,
  listMessages,
  markRead,
  recallMessage,
  retryAiReply,
  sendMedia,
  sendText,
  sendVoice,
  syncMessages,
  type ChatAiState,
  type ChatMessage,
  type ChatMessageListFilters,
} from '@/api/chat';
import { uploadPrivateFile } from '@/api/storage';
import { chooseFiles } from '@/platform';
import { useChatHub } from '@/composables/use-chat-hub';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { canRecall, messagePreviewText, toDurationSeconds } from '@/utils/chat-message';
import {
  EMPTY_CHAT_HISTORY_FILTER,
  filterHintText,
  inlineQuoteLineOf,
  isFilterActive,
  isQuotable,
  messageTypeFilterOptions,
  messageMatchesFilter,
  quoteLineOf,
  toUtcRange,
  type ChatHistoryFilter,
} from '@/utils/chat-quote';
import {
  advanceCursor,
  hasSequenceGap,
  mergeMessages,
  maxChangeSequence,
  shouldContinueSync,
  visibleSyncedRows,
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
  SYNC_TRUNCATED_TEXT,
} from '@/utils/chat-sync';
import { navigateTo } from '@/utils/navigate';
import { formatDuration, formatTime } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';
import { chooseImage } from '@/utils/upload';

/** 大小上限按移动端流量取的经验值，远低于 Storage 210MB 请求限制。 */
const IMAGE_MAX_SIZE = 10 * 1024 * 1024;
const FILE_MAX_SIZE = 50 * 1024 * 1024;
const MESSAGE_PAGE_SIZE = 30;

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
/** 首次加载成功后才允许 onShow 补拉，避免与 onLoad 的首屏请求并发。 */
let loadedOnce = false;
const scrollTop = ref(0);
const userId = computed(() => currentUserId());

/** 引用中的目标消息 id；渲染与发送都按它在当前已加载集合里回查原文，读不回来只显示占位。 */
const quoteId = ref('');

/** 已生效的历史筛选；分页请求与实时消息入列判定都用它。 */
const filter = ref<ChatHistoryFilter>({ ...EMPTY_CHAT_HISTORY_FILTER });
const filterOpen = ref(false);
const draftType = ref('');
const draftFrom = ref('');
const draftTo = ref('');

const quoteTarget = computed(() => findLoadedMessage(quoteId.value));
const quoteBarText = computed(() => quoteLineOf(quoteTarget.value));
const filterHint = computed(() => filterHintText(filter.value));

/** 私有附件无法直连展示，取回后的平台本地路径（H5 为 blob 地址，小程序为临时文件）。 */
const imageUrls = ref<Record<string, string>>({});

/** 语音同样经代理下载后缓存本地路径，点开才取，避免整屏预下载。 */
const voiceUrls = ref<Record<string, string>>({});
const playingId = ref('');

/** 补拉游标：本页已见过的最大 changeSequence，撤回改写旧消息也会推进它。 */
const cursor = ref(0);
const syncing = ref(false);

/** 私聊内 AI 自动回复状态；只是增强信息，取不到按「无 AI」处理，不阻断会话。 */
const aiState = ref<ChatAiState | null>(null);
const aiRetrying = ref(false);
/** AI 状态归属的账号：换号 / 切组织后旧状态必须失效，不能把上个账号的模型与失败态显示出来。 */
let aiOwnerId = '';
/** 只采纳最后一次加载。迟到的失败或旧模型响应不能清掉更新的状态。 */
let aiLoadSeq = 0;

const recording = ref(false);
const elapsedSeconds = ref(0);
let recordStart = 0;
let recordTimer: ReturnType<typeof setInterval> | null = null;

function isRenderedImage(message: ChatMessage): boolean {
  return message.messageType === 'image' && Boolean(imageUrls.value[message.id]);
}

/** 被引用消息在当前已加载集合里回查原文；服务端已下发内联摘要时优先用摘要，这里只是兜底。 */
function findLoadedMessage(id?: string): ChatMessage | null {
  if (!id) {
    return null;
  }

  return messages.value.find((item) => item.id === id) ?? null;
}

function currentFilters(): ChatMessageListFilters {
  return {
    messageType: filter.value.messageType || undefined,
    from: filter.value.from || undefined,
    to: filter.value.to || undefined,
  };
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
    const result = await listMessages(sessionId.value, 1, MESSAGE_PAGE_SIZE, currentFilters());
    messages.value = [...result.items].reverse();
    totalCount.value = result.totalCount;
    pageIndex.value = 1;
    finished.value = messages.value.length >= result.totalCount;
    state.value = messages.value.length ? 'ready' : 'empty';
    loadedOnce = true;
    cursor.value = maxChangeSequence(messages.value);
    const latest = messages.value[messages.value.length - 1];
    // 已读回执只在无筛选时推进：筛选页里的「最新」不代表会话最新，拿它 markRead 会误清范围外未读。
    // 不按发送人过滤：最新一条恰是自己发的时（如另一台设备发的），之前的未读也必须清掉。
    if (latest && !isFilterActive(filter.value)) {
      void markRead(sessionId.value, latest.id).catch(() => undefined);
    }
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
    const result = await listMessages(sessionId.value, pageIndex.value + 1, MESSAGE_PAGE_SIZE, currentFilters());
    const older = [...result.items].reverse();
    // 补拉可能已经把这几条带进时间线，按 id 去重后再按 sequence 排序，避免同一条消息显示两遍
    messages.value = mergeMessages(messages.value, older);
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

/**
 * 实时推送与本地发送回包共用的入列口径：按 id 去重，再按当前筛选决定是否入列；
 * 不符合筛选的消息不入列也不计数（消息仍在服务端，取消筛选或重新进页按分页链路取回，不伪造插入）。
 */
function appendMessage(message: ChatMessage): boolean {
  if (messages.value.some((item) => item.id === message.id)) {
    return false;
  }
  // 游标记的是「本页已见过的变更」，与被筛选条件挡住无关；不先推进就会在补拉时把同一条重复拉回来
  cursor.value = Math.max(cursor.value, message.changeSequence || 0);
  if (!messageMatchesFilter(message, filter.value)) {
    return false;
  }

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
  return true;
}

/** 发送成功后的统一处理：按当前筛选决定入列；被筛选挡住时只提示，不伪造插入。 */
function acceptSent(message: ChatMessage): void {
  const appended = appendMessage(message);
  if (!appended && isFilterActive(filter.value) && !messages.value.some((item) => item.id === message.id)) {
    showToast('已发送，当前筛选条件下不显示');
  }
}

/** 把补拉结果并进时间线：撤回条目清掉本地图片/语音缓存，新增条目计入总数并推进已读。 */
function applySynced(rows: ChatMessage[]): void {
  if (!rows.length) {
    return;
  }

  const known = new Set(messages.value.map((item) => item.id));
  for (const row of rows) {
    if (row.messageType === 'recalled' && known.has(row.id)) {
      if (playingId.value === row.id) {
        voice?.stop();
        playingId.value = '';
      }
      delete imageUrls.value[row.id];
      delete voiceUrls.value[row.id];
    }
  }

  const before = messages.value.length;
  messages.value = mergeMessages(messages.value, rows);
  const added = messages.value.length - before;
  if (added > 0) {
    totalCount.value += added;
    finished.value = messages.value.length >= totalCount.value;
  }
  cursor.value = Math.max(cursor.value, maxChangeSequence(rows));
  if (state.value === 'empty' && messages.value.length) {
    state.value = 'ready';
  }
  void hydrateImages(rows);

  const newest = messages.value[messages.value.length - 1];
  // 已读只在无筛选时推进，且服务端只认前进；重复 markRead 没有意义，所以只处理本次真正见到的新消息。
  // 最新一条是自己的消息时同样推进，否则它之前的未读会一直留在会话列表上。
  if (newest && !known.has(newest.id) && !isFilterActive(filter.value)) {
    void markRead(sessionId.value, newest.id).catch(() => undefined);
  }
  if (atBottom.value) void scrollBottom();
}

/**
 * 断线 / 跳号补拉：按 changeSequence 游标取回漏掉的变更，覆盖实时通道拿不到的两类情况——
 * 断开期间的新消息，以及旧消息被撤回（撤回不产生新行，只改写那一条的 changeSequence）。
 * 只认服务端游标，不自己猜缺了哪几条；翻页到服务端说没有更多或本轮游标没前进为止。
 */
async function backfill(): Promise<void> {
  if (syncing.value) {
    return;
  }
  syncing.value = true;
  try {
    let from = cursor.value;
    let rounds = 0;
    let truncated = false;
    while (rounds < SYNC_MAX_ROUNDS) {
      rounds += 1;
      const result = await syncMessages(sessionId.value, from, SYNC_LIMIT);
      applySynced(visibleSyncedRows(result.items, filter.value, new Set(messages.value.map((item) => item.id))));
      const next = advanceCursor(from, result);
      const keepGoing = shouldContinueSync(from, next, result);
      from = next;
      if (!keepGoing) {
        break;
      }
      truncated = result.hasMore;
    }
    cursor.value = Math.max(cursor.value, from);
    if (truncated) {
      showToast(SYNC_TRUNCATED_TEXT);
    }
  } catch (error) {
    // 补拉失败不打断当前浏览：消息仍在服务端，下拉刷新或重新进页会按分页链路取回
    toastError(error, '新消息同步失败');
  } finally {
    syncing.value = false;
  }
}

async function send(): Promise<void> {
  const content = draft.value.trim();
  if (!content || sending.value) return;
  sending.value = true;
  try {
    const message = await sendText(sessionId.value, content, quoteId.value || undefined);
    draft.value = '';
    quoteId.value = '';
    acceptSent(message);
  } catch (error) {
    // 拉黑、引用不存在等由服务端判定，直接透出业务文案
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
    const message = await sendMedia(sessionId.value, kind, uploaded.contentUrl, fileName, quoteId.value || undefined);
    quoteId.value = '';
    acceptSent(message);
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
        // 临时文件不会持久化，不能提示已保存，否则用户会误以为文件已落到本地
        showToast('当前离线文件仅临时缓存，且该平台不支持预览此类型');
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

/**
 * 长按操作：引用对所有未撤回消息开放；撤回入口只用「本人发送且未撤回」判定，
 * 是否超 2 分钟、引用是否有效等交给服务端裁决，失败按服务端原文提示。
 */
function onMessageLongPress(message: ChatMessage): void {
  if (!isQuotable(message)) return;
  const recallable = canRecall(message, userId.value);
  uni.showActionSheet({
    itemList: recallable ? ['引用', '撤回'] : ['引用'],
    success: (res) => {
      if (res.tapIndex === 0) {
        quoteId.value = message.id;
        return;
      }
      if (recallable) void doRecall(message);
    },
  });
}

function cancelQuote(): void {
  quoteId.value = '';
}

function openFilter(): void {
  draftType.value = filter.value.messageType;
  draftFrom.value = filter.value.fromText;
  draftTo.value = filter.value.toText;
  filterOpen.value = true;
}

function closeFilter(): void {
  filterOpen.value = false;
}

function onDraftFromChange(event: { detail: { value: string } }): void {
  draftFrom.value = event.detail.value ?? '';
}

function onDraftToChange(event: { detail: { value: string } }): void {
  draftTo.value = event.detail.value ?? '';
}

/** 日期 picker 没有「清空」项，单独给一个清除行，避免只能改选别的日子。 */
function clearDraftDates(): void {
  draftFrom.value = '';
  draftTo.value = '';
}

function applyFilter(): void {
  const range = toUtcRange(draftFrom.value || undefined, draftTo.value || undefined);
  filter.value = {
    messageType: draftType.value,
    from: range.from,
    to: range.to,
    fromText: range.fromText,
    toText: range.toText,
  };
  filterOpen.value = false;
  void loadFirst();
}

/** 重置回默认全量：清空生效条件与弹层草稿，重新走首页加载。 */
function resetFilter(): void {
  filter.value = { ...EMPTY_CHAT_HISTORY_FILTER };
  draftType.value = '';
  draftFrom.value = '';
  draftTo.value = '';
  filterOpen.value = false;
  void loadFirst();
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
  // 撤回改写了这条的 changeSequence，不推进游标会让后续补拉以为还有没看到的变更
  cursor.value = Math.max(cursor.value, recalled.changeSequence || 0);
}

/** AI 标识文案：带上生成时用的模型码，模型码缺失时只标「AI 生成」。 */
function aiTagText(message: ChatMessage): string {
  return message.aiModelCode ? `AI 生成 · ${message.aiModelCode}` : 'AI 生成';
}

/**
 * 取私聊 AI 自动回复状态。群聊与未启用 AI 的私聊同样正常返回 isAi=false，所以不按会话类型预判；
 * 记录本次归属账号，返回时若账号已变则丢弃结果，避免换号后把旧账号的 AI 状态留在页面上。
 */
async function loadAiState(): Promise<void> {
  const owner = userId.value;
  const seq = ++aiLoadSeq;
  aiOwnerId = owner;
  try {
    const next = await getAiState(sessionId.value);
    if (seq !== aiLoadSeq || owner !== userId.value) return;
    aiState.value = next;
  } catch {
    // AI 状态只是增强信息，服务端拒绝或网络异常都按「无 AI」处理。过期请求直接丢弃。
    if (seq !== aiLoadSeq || owner !== userId.value) return;
    aiState.value = null;
  }
}

/** 只有最近一次回复失败、且那条用户消息 id 还在时才给重试入口。 */
const aiRetrySourceId = computed(() =>
  aiState.value?.replyState === 'failed' ? aiState.value.sourceMessageId || '' : ''
);

/**
 * 重试只对 state.sourceMessageId 那条用户消息合法，服务端对其它 id 直接拒绝，因此入口只挂在那一条上。
 * 调用成功不等于生成成功：重新拉状态后由 replyState 决定入口是否消失。
 */
async function retryAi(message: ChatMessage): Promise<void> {
  if (aiRetrying.value || message.id !== aiRetrySourceId.value) return;
  aiRetrying.value = true;
  try {
    await retryAiReply(sessionId.value, message.id);
    await loadAiState();
  } catch (error) {
    toastError(error, '重试失败');
  } finally {
    aiRetrying.value = false;
  }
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
    const message = await sendVoice(
      sessionId.value,
      uploaded.contentUrl,
      toDurationSeconds(ms),
      quoteId.value || undefined
    );
    quoteId.value = '';
    acceptSent(message);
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
 * 统一交给 appendMessage——按 id 去重、按当前筛选决定是否入列，
 * 不符合筛选的推送不入列也不计数，取消筛选或重新进页时按分页链路取回。
 */
function onPushed(message: ChatMessage): void {
  if (message.sessionId !== sessionId.value) return;
  // 先判跳号再入列：appendMessage 会把游标推到这条之后，空洞就看不过了
  const gap = hasSequenceGap(cursor.value, message);
  appendMessage(message);
  // 跳号说明中间还有变更没到手（断线期间的消息、以及不产生新行的撤回），按游标补拉
  if (gap) void backfill();
}

/**
 * 服务端撤回成功后向会话分组推 MessageRecalled（载荷是撤回后的完整 DTO），
 * 与本地 doRecall 走同一个 applyRecall 就地收敛，非 H5 端没有实时通道时靠下次进页 HTTP 拉取。
 */
function onRecalledPushed(message: ChatMessage): void {
  if (message.sessionId !== sessionId.value) return;
  applyRecall(message);
}

/** 重连后是一条新连接，断开期间的消息与撤回都只能在入组后按游标补一次，AI 状态同理只在服务端。 */
function onHubReconnected(): void {
  if (sessionId.value) {
    void backfill();
    void loadAiState();
  }
}

const hub = useChatHub({
  onMessage: onPushed,
  onMessageRecalled: onRecalledPushed,
  onReconnected: onHubReconnected,
});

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
  void loadAiState();
});

// onLoad 与首次 onShow 都会走，入组统一放这里，从成员页返回时也会重新入组
onShow(() => {
  if (!sessionId.value) return;
  // 换号 / 切组织后先把上一个账号的 AI 状态清掉，避免用旧模型与旧失败态渲染
  if (aiOwnerId && aiOwnerId !== userId.value) {
    aiState.value = null;
  }
  void hub.join(sessionId.value);
  // 从设置页切完模型返回时，这里的重拉保证状态与实际选择一致
  void loadAiState();
  // 小程序没有实时通道，切回前台只能靠 onShow 按游标补拉；首屏请求在途时不并发
  if (loadedOnce && state.value !== 'loading') {
    void backfill();
  }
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

  /* 提示条与引用条都是真实占位，出现时同步收缩滚动区，否则底栏会盖住列表末尾 */
  &--quoted {
    height: calc(
      100vh - #{$hui-header-height} - #{$hui-tap-height} - #{$hui-spacing-sm} * 2 - #{$hui-row-dense} -
        #{$hui-spacing-xs} - env(safe-area-inset-bottom)
    );
  }

  &--filtered {
    height: calc(
      100vh - #{$hui-header-height} - #{$hui-tap-height} - #{$hui-spacing-sm} * 2 - #{$hui-row-dense} -
        env(safe-area-inset-bottom)
    );
  }

  &--filtered.messages--quoted {
    height: calc(
      100vh - #{$hui-header-height} - #{$hui-tap-height} - #{$hui-spacing-sm} * 2 - #{$hui-row-dense} * 2 -
        #{$hui-spacing-xs} - env(safe-area-inset-bottom)
    );
  }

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

  &__bubble--bare &__quote {
    margin: $hui-spacing-sm $hui-spacing-base $hui-spacing-xs;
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

  &__ai {
    display: block;
    margin-bottom: 4rpx;
    font-size: $hui-font-size-xs;
    font-weight: $hui-font-weight-medium;
    color: $hui-color-primary-text;
  }

  &--mine &__ai {
    color: $hui-text-color-inverse;
  }

  &__sender {
    display: block;
    margin-bottom: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  /* 引用条：命中显示「发送人：摘要」，读不回来显示固定占位，不显示 fileUrl */
  &__quote {
    margin-bottom: $hui-spacing-xs;
    padding: $hui-spacing-xs $hui-spacing-sm;
    background: $hui-bg-color-page;
    border-left: 6rpx solid $hui-border-color-strong;
    border-radius: $hui-radius-sm;
  }

  &__quote-text {
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
    word-break: break-all;
  }

  &--mine &__quote {
    background: rgba(255, 255, 255, 0.22);
  }

  &--mine &__quote-text {
    color: $hui-text-color-inverse;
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
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__row {
    display: flex;
    align-items: flex-end;
  }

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

.quote-bar {
  display: flex;
  align-items: center;
  height: $hui-row-dense;
  margin-bottom: $hui-spacing-xs;
  padding: 0 $hui-spacing-sm;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-base;
  box-sizing: border-box;

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__close {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: $hui-row-dense;
    height: $hui-row-dense;
    margin-left: $hui-spacing-xs;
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

/* AI 失败重试入口：来源消息总在「我」这一侧，右对齐贴着它下方；文字按钮，热区靠内边距补足 */
.ai-retry {
  display: flex;
  justify-content: flex-end;
  margin: $hui-spacing-xs $hui-gap-page-x 0;

  &__text {
    padding: $hui-spacing-xs $hui-spacing-base;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;
  }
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

  &--quoted {
    bottom: calc(
      #{$hui-tap-height} + #{$hui-spacing-sm} * 2 + #{$hui-row-dense} + #{$hui-spacing-xs} +
        env(safe-area-inset-bottom)
    );
  }

  &__text {
    padding: $hui-spacing-xs $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background: rgba(0, 0, 0, 0.7);
    border-radius: $hui-radius-pill;
  }
}

.filter-hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: $hui-row-dense;
  padding: 0 $hui-gap-page-x;
  background: $hui-color-primary-light;
  border-bottom: $hui-hairline;
  box-sizing: border-box;

  &__text {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }

  &__clear {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    height: $hui-row-dense;
    padding: 0 $hui-spacing-sm;
  }

  &__clear-text {
    font-size: $hui-font-size-xs;
    color: $hui-color-primary-text;
  }
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;

  /* 令牌里没有遮罩色，用正文深色 + 透明度压暗背景，与会话外浮层同一手法 */
  &__scrim {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    background: $hui-text-color;
    opacity: 0.42;
  }

  &__panel {
    position: relative;
    width: 100%;
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
    box-shadow: $hui-shadow-pop;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__label {
    display: block;
    margin-top: $hui-spacing-base;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    margin-top: $hui-spacing-sm;
  }

  &__chip {
    min-height: $hui-tap-height;
    padding: $hui-spacing-xs $hui-spacing-base;
    margin: 0 $hui-spacing-sm $hui-spacing-sm 0;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-tight;

    &.is-on {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: $hui-tap-height;
    border-bottom: $hui-hairline;

    &--clear {
      border-bottom: none;
    }
  }

  &__row-label {
    flex-shrink: 0;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__row-value {
    flex: 1;
    min-width: 0;
    margin-right: $hui-spacing-xs;
    font-size: $hui-font-size-base;
    text-align: right;
    color: $hui-text-color;

    &--empty {
      color: $hui-text-color-placeholder;
    }
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-base;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;

    &--strong {
      color: $hui-color-primary-text;
      font-weight: $hui-font-weight-medium;
    }
  }
}
</style>
