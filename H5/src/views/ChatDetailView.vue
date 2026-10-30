<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast, type PickerConfirmEventParams } from 'vant';

import * as chatApi from '@/api/modules/chat';
import * as socialApi from '@/api/modules/social';
import * as storageApi from '@/api/modules/storage';
import ChatBubble from '@/components/ChatBubble.vue';
import { useChatHub } from '@/composables/useChatHub';
import { useKeyboardInset } from '@/composables/useKeyboardInset';
import StateBlock from '@/components/StateBlock.vue';
import { useAuthStore } from '@/stores/auth';
import { useAuthorStore } from '@/stores/authors';
import type { ChatAiState, ChatMemberDto, ChatMessageDto, ChatSessionDto } from '@/types/chat';
import type { FriendDto } from '@/types/social';
import { formatChatTime } from '@/utils/format';
import {
  filterSummaryOf,
  inlineQuoteLineOf,
  isFilterActive,
  matchesMessageFilter,
  messageTypeFilterOptions,
  normalizeDayRange,
  quoteSummaryOf,
  toUtcRange,
  type AppliedFilter,
  type ChatMessageFilter,
} from '@/utils/chatQuote';
import {
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
  SYNC_TRUNCATED_TEXT,
  advanceCursor,
  hasSequenceGap,
  maxChangeSequence,
  mergeMessages,
  shouldContinueSync,
  visibleSyncedRows,
} from '@/utils/chatSync';
import {
  GROUP_MEMBER_LIMIT,
  MAX_VOICE_SECONDS,
  canRecall,
  canManageMembers,
  canRemoveMember,
  inviteCandidates,
  inviteResultText,
  pickVoiceMime,
  recallText,
  removedMemberText,
  voiceFileName,
  voiceSeconds,
} from '@/utils/chat';
import { mediaRetryDelay } from '@/utils/chatMedia';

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
/** 弱网下取字节失败的图片消息：留着给重连、回到前台或点击气泡重试，而不是永远停在「图片加载中」 */
const imageFailed = ref<Record<string, true>>({});
const members = ref<ChatMemberDto[]>([]);
const membersPopup = ref(false);
const friends = ref<FriendDto[]>([]);
const friendsLoaded = ref(false);
const friendsLoading = ref(false);
const invitePopup = ref(false);
const inviteSelected = ref<string[]>([]);
const inviting = ref(false);
const removing = ref(false);
let pageIndex = 1;
/** 补拉游标：本窗口已见过的最大 changeSequence，0 表示首页还没成功拉到过 */
const cursor = ref(0);
const syncing = ref(false);
/** 图片取字节的在途标记与退避定时器：同一条不并发拉、失败也不会无限重试 */
const imageLoading = new Set<string>();
const imageAttempts: Record<string, number> = {};
const imageRetryTimers = new Map<string, number>();

/** 私聊内 AI 自动回复状态：拿不到就当作没有这块 UI，不阻断聊天 */
const aiState = ref<ChatAiState | null>(null);
const aiRetrying = ref(false);

/** 当前引用的目标消息 id；草稿条的原文取自已加载集合，气泡内的引用摘要另有服务端内联字段 */
const quotedId = ref('');

/** 引用筛选草稿：类型为 ''（全部）+ 本地日范围；applied 才是生效态 */
const filterPopup = ref(false);
const filterType = ref('');
const filterStart = ref('');
const filterEnd = ref('');
const appliedFilter = ref<AppliedFilter | null>(null);
const typePickerPopup = ref(false);
const startPickerPopup = ref(false);
const endPickerPopup = ref(false);
const startDateValue = ref<string[]>([]);
const endDateValue = ref<string[]>([]);
const FILTER_MIN_DATE = new Date(2010, 0, 1);

type VoicePhase = 'idle' | 'recording' | 'uploading';
const voicePhase = ref<VoicePhase>('idle');
const voiceElapsed = ref(0);
const voiceUrls = ref<Record<string, string>>({});
const voiceBusyId = ref('');
const playingVoiceId = ref('');
let mediaRecorder: MediaRecorder | null = null;
let micStream: MediaStream | null = null;
let voiceChunks: Blob[] = [];
let voiceStartMs = 0;
let voiceMime = '';
let voiceCancelled = false;
let voiceTimer: number | undefined;
let voiceAudio: HTMLAudioElement | null = null;

/** 只为决定撤回入口是否出现而走的钟；超时的最终判定交给服务端文案，避免设备时钟偏差硬拦 */
const nowTick = ref(Date.now());
let recallTicker: number | undefined;

const session = computed(() => sessions.value.find((item) => item.id === sessionId.value));
const title = computed(() => session.value?.name || (session.value?.type === 'private' ? '私聊' : '聊天'));
const isGroup = computed(() => session.value?.type !== 'private');
/** 管理入口（邀请 / 移出）只对会话所有者开放，口径与 Core 的 EnsureOwnerAsync 一致 */
const canManage = computed(() => canManageMembers(session.value, auth.userId));
/** 已经在群里的联系人不再出现在候选里，避免勾完得到「新增 0 人」 */
const inviteList = computed(() => inviteCandidates(friends.value, members.value.map((item) => item.userId), auth.userId));
const inviteFull = computed(() => members.value.length >= GROUP_MEMBER_LIMIT);
const voiceCounterText = computed(() => {
  if (voicePhase.value === 'uploading') return '语音上传中…';
  const current = formatSeconds(voiceElapsed.value);
  const total = formatSeconds(MAX_VOICE_SECONDS);
  return `${current} / ${total}`;
});

function formatSeconds(total: number): string {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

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

const messageIndex = computed(() => new Map(messages.value.map((item) => [item.id, item])));

/**
 * 引用条文案：优先用服务端随消息内联的被引用摘要（跨分页、跨会话都能命中），
 * 内联字段缺失才退回「已加载集合内查找」；两处都落空就固定「引用了一条消息」，
 * 不用本地缓存伪造原文，也不猜发送人。
 */
function quoteTextOf(message: ChatMessageDto): string {
  if (!message.replyMessageId) {
    return '';
  }
  const inline = inlineQuoteLineOf(message);
  if (inline) {
    return inline;
  }
  const target = messageIndex.value.get(message.replyMessageId) ?? null;
  return quoteSummaryOf(target, target ? nameOf(target) : '');
}

const quotedTarget = computed(() =>
  quotedId.value ? messageIndex.value.get(quotedId.value) ?? null : null,
);
const quotedText = computed(() =>
  quoteSummaryOf(quotedTarget.value, quotedTarget.value ? nameOf(quotedTarget.value) : ''),
);

function startQuote(message: ChatMessageDto) {
  quotedId.value = message.id;
}

function cancelQuote() {
  quotedId.value = '';
}

/** 发送时统一从这里取，乐观追加的是服务端回吐的 DTO，replyMessageId 已随行，渲染口径一致 */
function quoteForSend(): string | undefined {
  return quotedId.value || undefined;
}

const filtered = computed(() => isFilterActive(appliedFilter.value));
const appliedFilterText = computed(() => (appliedFilter.value ? filterSummaryOf(appliedFilter.value) : ''));

function currentMessageFilter(): ChatMessageFilter | undefined {
  const applied = appliedFilter.value;
  return applied ? { messageType: applied.messageType, from: applied.from, to: applied.to } : undefined;
}

function filterTypeTextOf(value: string): string {
  return messageTypeFilterOptions.find((item) => item.value === value)?.text ?? '全部';
}

/**
 * 本人发送的消息按当前筛选决定是否入列，判定口径与 MessageCreated 推送完全一致。
 * 被筛掉时明确提示，既不静默丢弃，也不把筛选窗口偷偷放宽成全量。
 */
function appendOwnMessage(message: ChatMessageDto): boolean {
  if (appliedFilter.value && !matchesMessageFilter(message, appliedFilter.value)) {
    showToast('已发送，当前筛选条件下不显示');
    return false;
  }
  messages.value.push(message);
  return true;
}

function applyFilter() {
  const range = toUtcRange(filterStart.value, filterEnd.value);
  const days = normalizeDayRange(filterStart.value, filterEnd.value);
  const next: AppliedFilter = {
    messageType: filterType.value,
    from: range.from,
    to: range.to,
    startDay: days.startDay || undefined,
    endDay: days.endDay || undefined,
  };
  appliedFilter.value = isFilterActive(next) ? next : null;
  filterPopup.value = false;
  void loadFirst();
}

function resetFilter() {
  filterType.value = '';
  filterStart.value = '';
  filterEnd.value = '';
  appliedFilter.value = null;
  filterPopup.value = false;
  void loadFirst();
}

function onTypeConfirm({ selectedValues }: PickerConfirmEventParams) {
  filterType.value = String(selectedValues[0] ?? '');
  typePickerPopup.value = false;
}

function todayArray(): string[] {
  const now = new Date();
  return [
    String(now.getFullYear()),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ];
}

function openStartPicker() {
  startDateValue.value = filterStart.value ? filterStart.value.split('-') : todayArray();
  startPickerPopup.value = true;
}

function openEndPicker() {
  endDateValue.value = filterEnd.value ? filterEnd.value.split('-') : todayArray();
  endPickerPopup.value = true;
}

function onStartConfirm({ selectedValues }: { selectedValues: string[] }) {
  filterStart.value = selectedValues.join('-');
  startPickerPopup.value = false;
}

function onEndConfirm({ selectedValues }: { selectedValues: string[] }) {
  filterEnd.value = selectedValues.join('-');
  endPickerPopup.value = false;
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

function clearImageRetry(messageId: string) {
  const timer = imageRetryTimers.get(messageId);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    imageRetryTimers.delete(messageId);
  }
}

/**
 * 单张图片取字节：Chat 附件代理对非成员 403、弱网下请求也可能直接超时，
 * 失败后按 chatMedia 的有界退避自动重试；次数用尽则落到可点击重试的失败态，
 * 由重连 / 回到前台 / 用户点击重新开始一轮，不再静默停在加载中。
 */
async function loadImage(message: ChatMessageDto) {
  if (!message.fileUrl || imageUrls.value[message.id] || imageLoading.has(message.id)) return;
  clearImageRetry(message.id);
  imageLoading.add(message.id);
  try {
    // 自动重试期间不逐次弹网络 Toast，失败最终由气泡内的可点击态表达
    const blob = await chatApi.downloadAttachment(sessionId.value, message.id, true);
    imageUrls.value[message.id] = URL.createObjectURL(blob);
    delete imageFailed.value[message.id];
    delete imageAttempts[message.id];
  } catch {
    const failedAttempts = (imageAttempts[message.id] ?? 0) + 1;
    imageAttempts[message.id] = failedAttempts;
    const delay = mediaRetryDelay(failedAttempts);
    if (delay === null) {
      imageFailed.value[message.id] = true;
    } else {
      imageRetryTimers.set(message.id, window.setTimeout(() => {
        imageRetryTimers.delete(message.id);
        void loadImage(message);
      }, delay));
    }
  } finally {
    imageLoading.delete(message.id);
  }
}

async function hydrateImages(rows: ChatMessageDto[]) {
  const targets = rows.filter((message) =>
    message.messageType === 'image' && message.fileUrl && !imageUrls.value[message.id]);
  await Promise.all(targets.map((message) => loadImage(message)));
}

function retryImage(message: ChatMessageDto) {
  if (imageLoading.has(message.id)) return;
  delete imageFailed.value[message.id];
  imageAttempts[message.id] = 0;
  clearImageRetry(message.id);
  void loadImage(message);
}

/** 回到前台 / 重连后整窗重试一轮失败图片：网络条件已变化，之前的失败结论不能沿用 */
function retryFailedImages() {
  for (const messageId of Object.keys(imageFailed.value)) {
    const message = messages.value.find((item) => item.id === messageId);
    if (message) retryImage(message);
  }
}

function ensureAuthors(rows: ChatMessageDto[]) {
  void authors.ensure(rows.map((message) => message.senderId)).catch(() => undefined);
}

async function loadFirst() {
  loading.value = true;
  failed.value = false;
  try {
    sessions.value = await chatApi.getSessions();
    const result = await chatApi.getMessages(sessionId.value, 1, 30, currentMessageFilter());
    messages.value = [...result.items].reverse();
    pageIndex = 1;
    cursor.value = maxChangeSequence(messages.value);
    finished.value = result.items.length >= result.totalCount;
    ensureAuthors(messages.value);
    const latest = messages.value[messages.value.length - 1];
    if (latest && latest.senderId !== auth.userId && !appliedFilter.value) {
      void chatApi.markRead(sessionId.value, latest.id).catch(() => undefined);
    }
    void hydrateImages(messages.value);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
  // StateBlock 在 loading 期间不渲染插槽，messageBox 还是 null，贴底只能等三态切完再走一次
  if (!failed.value) await scrollBottom();
}

async function loadMore() {
  if (loadingMore.value || finished.value) return;
  loadingMore.value = true;
  try {
    // 翻页沿用生效筛选：服务端分页本身就按筛选条件计数，窗口不会混入范围外消息
    const result = await chatApi.getMessages(sessionId.value, pageIndex + 1, 30, currentMessageFilter());
    // 补拉（backfill）会把最新消息并回窗口，翻页窗口可能与本地重叠，按 id 去重防重复行
    const known = new Set(messages.value.map((item) => item.id));
    const older = [...result.items].reverse().filter((item) => !known.has(item.id));
    const box = messageBox.value;
    const prevHeight = box?.scrollHeight ?? 0;
    const prevTop = box?.scrollTop ?? 0;
    if (older.length) {
      messages.value.unshift(...older);
      ensureAuthors(older);
      void hydrateImages(older);
    }
    pageIndex = result.pageIndex;
    finished.value = messages.value.length >= result.totalCount;
    if (!older.length) return;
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
    const message = await chatApi.sendText(sessionId.value, content, quoteForSend());
    appendOwnMessage(message);
    draft.value = '';
    quotedId.value = '';
    await scrollBottom();
  } catch {
    // 「引用消息不存在。」「双方存在拉黑关系…」等服务端原文由拦截器逐字 toast，这里不叠加笼统文案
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
    const message = await chatApi.sendMedia(sessionId.value, messageType, file.name, uploaded.contentUrl, quoteForSend());
    const appended = appendOwnMessage(message);
    quotedId.value = '';
    if (appended && messageType === 'image') await hydrateImages([message]);
    await scrollBottom();
  } catch {
    // 上传或发送失败的具体原因由拦截器 toast 服务端原文，这里不叠加笼统文案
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

function stopVoicePlayback() {
  if (voiceAudio) {
    voiceAudio.pause();
    voiceAudio = null;
  }
  playingVoiceId.value = '';
}

/** 语音只能用 Chat 受权代理换 objectURL：Storage 私有条目对非上传者 403，fileUrl 直连群成员必挂 */
async function toggleVoice(message: ChatMessageDto) {
  if (voiceBusyId.value) return;
  if (playingVoiceId.value === message.id) {
    stopVoicePlayback();
    return;
  }
  stopVoicePlayback();
  let url = voiceUrls.value[message.id];
  if (!url) {
    voiceBusyId.value = message.id;
    try {
      const blob = await chatApi.downloadAttachment(sessionId.value, message.id);
      url = URL.createObjectURL(blob);
      voiceUrls.value[message.id] = url;
    } catch {
      // 拒绝与网络提示由 http 拦截器统一 toast
      return;
    } finally {
      voiceBusyId.value = '';
    }
    // 拉取期间被撤回就不再播放
    if (messages.value.find((item) => item.id === message.id)?.messageType === 'recalled') return;
  }
  const audio = new Audio(url);
  voiceAudio = audio;
  playingVoiceId.value = message.id;
  audio.onended = () => {
    if (voiceAudio === audio) stopVoicePlayback();
  };
  audio.onerror = () => {
    if (voiceAudio === audio) {
      stopVoicePlayback();
      showToast('语音播放失败');
    }
  };
  try {
    await audio.play();
  } catch {
    if (voiceAudio === audio) {
      stopVoicePlayback();
      showToast('语音播放失败');
    }
  }
}

function releaseMessageMedia(messageId: string) {
  if (playingVoiceId.value === messageId) stopVoicePlayback();
  clearImageRetry(messageId);
  imageLoading.delete(messageId);
  delete imageAttempts[messageId];
  delete imageFailed.value[messageId];
  const cachedImage = imageUrls.value[messageId];
  if (cachedImage) {
    URL.revokeObjectURL(cachedImage);
    delete imageUrls.value[messageId];
  }
  const cachedVoice = voiceUrls.value[messageId];
  if (cachedVoice) {
    URL.revokeObjectURL(cachedVoice);
    delete voiceUrls.value[messageId];
  }
}

function recallable(message: ChatMessageDto): boolean {
  return canRecall(message, auth.userId, nowTick.value);
}

/** 撤回推送改写的是已存在那条，它的 changeSequence 是新号，游标必须先前进再判在不在窗口内 */
function applyRecalled(message: ChatMessageDto) {
  cursor.value = Math.max(cursor.value, message.changeSequence || 0);
  const index = messages.value.findIndex((item) => item.id === message.id);
  if (index === -1) return;
  messages.value[index] = message;
  releaseMessageMedia(message.id);
}

async function recall(message: ChatMessageDto) {
  try {
    await showConfirmDialog({
      title: '撤回消息',
      message: '撤回后本条消息内容将被清除，双方不可恢复。',
      confirmButtonText: '撤回',
      // 危险确认钮用项目的 --h5-danger，而不是 Vant 默认的 #ee0a24（第四种红）；
      // Dialog 的确认色只能由 JS 传字符串，拿不到 CSS 变量，因此这里显式同值
      confirmButtonColor: '#f0413c',
    });
  } catch {
    return;
  }
  // 「超过 2 分钟」「非本人发送」等拒绝文案由服务端给出并经拦截器 toast，本地不重复判断
  const recalled = await chatApi.recallMessage(sessionId.value, message.id).catch(() => null);
  if (recalled) applyRecalled(recalled);
}

function stopMicTracks() {
  micStream?.getTracks().forEach((track) => track.stop());
  micStream = null;
}

function clearVoiceTimer() {
  if (voiceTimer !== undefined) {
    clearInterval(voiceTimer);
    voiceTimer = undefined;
  }
}

async function startVoice() {
  if (voicePhase.value !== 'idle' || uploading.value) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('当前浏览器不支持录音，请使用最新版 Chrome / Edge / Safari');
    return;
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (error) {
    const name = (error as DOMException).name;
    showToast(
      name === 'NotAllowedError' || name === 'SecurityError'
        ? '麦克风权限被拒绝，请在浏览器设置中允许录音'
        : name === 'NotFoundError'
          ? '未检测到可用的麦克风设备'
          : '无法启动录音，请稍后重试',
    );
    return;
  }
  micStream = stream;
  voiceMime = pickVoiceMime((mime) => MediaRecorder.isTypeSupported(mime));
  const recorder = new MediaRecorder(stream, voiceMime ? { mimeType: voiceMime } : undefined);
  voiceChunks = [];
  voiceCancelled = false;
  recorder.ondataavailable = (event) => {
    if (event.data.size) voiceChunks.push(event.data);
  };
  recorder.onstop = () => {
    stopMicTracks();
    mediaRecorder = null;
    if (voiceCancelled) {
      voiceChunks = [];
      voicePhase.value = 'idle';
      return;
    }
    void uploadVoice(recorder.mimeType || voiceMime);
  };
  mediaRecorder = recorder;
  recorder.start(250);
  voiceStartMs = Date.now();
  voiceElapsed.value = 0;
  voicePhase.value = 'recording';
  clearVoiceTimer();
  voiceTimer = window.setInterval(() => {
    const elapsedMs = Date.now() - voiceStartMs;
    voiceElapsed.value = Math.floor(elapsedMs / 1000);
    if (elapsedMs >= MAX_VOICE_SECONDS * 1000) stopVoiceRecording();
  }, 250);
}

function stopVoiceRecording() {
  clearVoiceTimer();
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
}

function cancelVoice() {
  voiceCancelled = true;
  stopVoiceRecording();
}

/** 上传链路复用 storageApi.uploadFile(file, false)：bizType 由服务端维护，播放走 Chat 附件代理 */
async function uploadVoice(actualMime: string) {
  const seconds = voiceSeconds(Date.now() - voiceStartMs);
  const blob = new Blob(voiceChunks, { type: actualMime || 'audio/webm' });
  voiceChunks = [];
  if (!seconds) {
    voicePhase.value = 'idle';
    showToast(blob.size ? '录音时间太短' : '录音数据为空，未发送');
    return;
  }
  voicePhase.value = 'uploading';
  const file = new File([blob], voiceFileName(actualMime, Date.now()), { type: actualMime || 'audio/webm' });
  try {
    const uploaded = await storageApi.uploadFile(file, false);
    const message = await chatApi.sendVoice(sessionId.value, file.name, uploaded.contentUrl, seconds, quoteForSend());
    appendOwnMessage(message);
    quotedId.value = '';
    await scrollBottom();
  } catch {
    // 发送失败的具体原因（校验、网络）由拦截器 toast，这里不再叠加文案
  } finally {
    voicePhase.value = 'idle';
  }
}

async function openMembers() {
  membersPopup.value = true;
  if (members.value.length) return;
  await loadMembers();
}

async function loadMembers() {
  members.value = await chatApi.getMembers(sessionId.value).catch(() => []);
}

/** 好友列表只在第一次打开邀请面板时拉取；失败后允许再次进入时重试 */
async function openInvite() {
  inviteSelected.value = [];
  invitePopup.value = true;
  if (friendsLoaded.value || friendsLoading.value) return;
  friendsLoading.value = true;
  try {
    friends.value = await socialApi.getFriends();
    friendsLoaded.value = true;
  } finally {
    friendsLoading.value = false;
  }
}

function toggleInvite(userId: string) {
  inviteSelected.value = inviteSelected.value.includes(userId)
    ? inviteSelected.value.filter((id) => id !== userId)
    : [...inviteSelected.value, userId];
}

/** 群主点成员格才走移除流程，其它成员格只是展示，不挂点击行为 */
function onMemberTap(member: ChatMemberDto) {
  if (canRemoveMember(member, session.value, canManage.value)) void kickMember(member);
}

async function submitInvite() {
  const userIds = inviteSelected.value;
  if (!userIds.length || inviting.value) return;
  inviting.value = true;
  // 返回的是实际新增人数，已在群里的不计数；请求失败时拦截器已 toast，这里只收尾成功路径
  const added = await chatApi.addMembers(sessionId.value, userIds).catch(() => null);
  inviting.value = false;
  if (added === null) return;
  invitePopup.value = false;
  inviteSelected.value = [];
  showToast(inviteResultText(added, userIds.length));
  await loadMembers();
}

async function kickMember(member: ChatMemberDto) {
  if (removing.value) return;
  const name = member.nickname || member.name || '该成员';
  try {
    await showConfirmDialog({
      title: '移出群聊',
      message: `确定把「${name}」移出群聊吗？对方将不再收到该群消息。`,
      confirmButtonText: '移出',
      // 同上：危险确认钮走 --h5-danger 的同值，避免 Vant 默认红成为第四种颜色
      confirmButtonColor: '#f0413c',
    });
  } catch {
    return;
  }
  removing.value = true;
  const removed = await chatApi.removeMember(sessionId.value, member.userId).then(() => true, () => false);
  removing.value = false;
  if (!removed) return;
  showToast(removedMemberText(name));
  await loadMembers();
}

function openSettings() {
  void router.push({ name: 'chat-settings', params: { sessionId: sessionId.value } });
}

/**
 * 取私聊 AI 自动回复状态。群聊与未启用 AI 的私聊都会正常返回 isAi=false，
 * 所以不按会话类型预先跳过；失败按「没有 AI」处理，AI 只是增强信息，不能阻断聊天。
 */
async function loadAiState() {
  if (!auth.isLogin) return;
  aiState.value = await chatApi.getAiState(sessionId.value).catch(() => null);
}

/** 只有最近一次回复失败、且那条用户消息 id 还在时才给重试入口 */
const aiRetrySourceId = computed(() =>
  aiState.value?.replyState === 'failed' ? aiState.value.sourceMessageId || '' : '',
);

/**
 * 重试只对 state.sourceMessageId 那条消息合法，服务端对其它 id 直接拒绝，所以入口只挂在那一条上。
 * 调用成功不代表生成成功，重新拉状态后由 replyState 决定按钮是否消失。
 */
async function retryAi(message: ChatMessageDto) {
  if (aiRetrying.value || message.id !== aiRetrySourceId.value) return;
  aiRetrying.value = true;
  try {
    await chatApi.retryAiReply(sessionId.value, message.id);
    await loadAiState();
  } catch {
    // 拒绝原因由 http 拦截器 toast
  } finally {
    aiRetrying.value = false;
  }
}

/** 服务端在消息落库后往会话分组推 MessageCreated，自己发的消息也会推回来，按 id 去重 */
function onPushed(message: ChatMessageDto) {
  if (message.sessionId !== sessionId.value) return;
  // 先按旧游标判跳号：推送通道漏过消息时（断线重连后的第一条最常见）要靠补拉补齐
  const gap = hasSequenceGap(cursor.value, message);
  // 筛选生效时按当前条件决定入列：类型/时间不符不入列，也不把筛选态悄悄变回全量
  const hiddenByFilter = !!appliedFilter.value && !matchesMessageFilter(message, appliedFilter.value);
  if (!hiddenByFilter && !messages.value.some((item) => item.id === message.id)) {
    const box = messageBox.value;
    const atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
    messages.value.push(message);
    ensureAuthors([message]);
    void hydrateImages([message]);
    // 已读回执只在无筛选时推进：筛选列表里的「最新」不代表会话最新，拿它 markRead 会误清范围外未读
    if (message.senderId !== auth.userId && !appliedFilter.value) {
      void chatApi.markRead(sessionId.value, message.id).catch(() => undefined);
    }
    if (atBottom) void scrollBottom();
  }
  // 被筛掉也是「已经见过的变更」，游标照样前进，否则每次补拉都会把它再送一遍
  cursor.value = Math.max(cursor.value, message.changeSequence || 0);
  // AI 回复本身或其来源消息到达时刷新状态：失败态与可用模型都可能随之变化
  if (aiState.value?.isAi && (message.isAiGenerated || message.id === aiState.value.sourceMessageId)) {
    void loadAiState();
  }
  if (gap) void backfill();
}

const hub = useChatHub({
  onMessage: onPushed,
  onMessageRecalled: applyRecalled,
  // 重连除补拉消息，还要刷新 AI 状态：断线期间的回复结果与失败态只在服务端；
  // 图片失败也可能只是断网导致，连同失败图片一起重试
  onResumed: () => {
    void backfill();
    void loadAiState();
    retryFailedImages();
  },
});

/** 软键盘顶起输入区：iOS 键盘不改布局视口，用 visualViewport 差值给整页让位，弹出时顺带贴底 */
const { inset: keyboardInset } = useKeyboardInset();
watch(keyboardInset, (value, prev) => {
  if (value > prev) void scrollBottom();
});

/** 换号 / 切组织后上个账号的 AI 状态必须失效，否则会把旧账号的模型与失败态显示给新账号 */
watch(() => auth.userId, () => {
  aiState.value = null;
  aiRetrying.value = false;
});

/** 把补拉结果并进时间线：撤回条目释放本地图片/语音缓存，新入列的对方消息推进已读 */
function applySynced(rows: ChatMessageDto[]) {
  if (!rows.length) return;
  const known = new Set(messages.value.map((item) => item.id));
  for (const row of rows) {
    if (row.messageType === 'recalled' && known.has(row.id)) releaseMessageMedia(row.id);
  }
  const box = messageBox.value;
  const atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  const merged = mergeMessages(messages.value, rows);
  const added = merged.filter((item) => !known.has(item.id));
  messages.value = merged;
  if (added.length) {
    ensureAuthors(added);
    void hydrateImages(added);
  }
  const newest = merged[merged.length - 1];
  // 已读只在无筛选时推进，且只认本次真正见到的新消息，重复 markRead 没有意义
  if (newest && !known.has(newest.id) && newest.senderId !== auth.userId && !appliedFilter.value) {
    void chatApi.markRead(sessionId.value, newest.id).catch(() => undefined);
  }
  if (added.length && atBottom) void scrollBottom();
}

/**
 * 断线 / 跳号补拉：按 changeSequence 游标取回漏掉的变更，覆盖实时通道拿不到的两类情况——
 * 断开期间的新消息，以及旧消息被撤回（撤回不新增行，只改写那一条的 changeSequence）。
 * 只认服务端游标，不自己猜缺了哪几条；翻到服务端说没有更多、或游标不再前进为止。
 */
async function backfill() {
  if (!auth.isLogin || syncing.value || loading.value || failed.value) return;
  if (!cursor.value) {
    // 首页还没成功拉过（或会话本就空），没有可用游标，整窗交给 loadFirst 重拉
    await loadFirst();
    return;
  }
  syncing.value = true;
  try {
    let from = cursor.value;
    let rounds = 0;
    let truncated = false;
    while (rounds < SYNC_MAX_ROUNDS) {
      rounds += 1;
      const result = await chatApi.syncMessages(sessionId.value, from, SYNC_LIMIT);
      applySynced(visibleSyncedRows(result.items, appliedFilter.value, new Set(messages.value.map((item) => item.id))));
      const next = advanceCursor(from, result);
      const keepGoing = shouldContinueSync(from, next, result);
      from = next;
      if (!keepGoing) break;
      truncated = result.hasMore;
    }
    cursor.value = Math.max(cursor.value, from);
    if (truncated) showToast(SYNC_TRUNCATED_TEXT);
  } catch {
    // 补拉失败保留现有时间线；游标没前进，下次重连或回到前台仍会拉到同一批
  } finally {
    syncing.value = false;
  }
}

function onVisibilityChange() {
  if (document.visibilityState !== 'visible') return;
  void hub.resume();
  void backfill();
  void loadAiState();
  retryFailedImages();
}

onMounted(() => {
  void loadFirst();
  void loadAiState();
  void hub.join(sessionId.value);
  document.addEventListener('visibilitychange', onVisibilityChange);
  recallTicker = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 10_000);
});
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  void hub.stop();
  if (recallTicker !== undefined) clearInterval(recallTicker);
  clearVoiceTimer();
  imageRetryTimers.forEach((timer) => window.clearTimeout(timer));
  imageRetryTimers.clear();
  imageLoading.clear();
  voiceCancelled = true;
  stopVoiceRecording();
  stopMicTracks();
  stopVoicePlayback();
  Object.values(imageUrls.value).forEach((url) => URL.revokeObjectURL(url));
  Object.values(voiceUrls.value).forEach((url) => URL.revokeObjectURL(url));
});
</script>

<template>
  <div class="chat-detail" :style="keyboardInset ? { paddingBottom: `${keyboardInset}px` } : undefined">
    <van-nav-bar :title="title" left-arrow fixed placeholder @click-left="router.back()">
      <template #right>
        <span class="nav-ops">
          <van-icon name="filter-o" size="20" class="nav-op" :class="{ 'nav-op--on': filtered }" @click="filterPopup = true" />
          <van-icon name="friends-o" size="20" class="nav-op" @click="openMembers" />
          <van-icon name="ellipsis" size="20" class="nav-op" @click="openSettings" />
        </span>
      </template>
    </van-nav-bar>

    <div v-if="filtered" class="filter-bar">
      <span class="filter-bar-text">筛选生效：{{ appliedFilterText }}（按消息时间）</span>
      <button type="button" class="filter-bar-reset" @click="resetFilter">重置</button>
    </div>

    <StateBlock
      :loading="loading"
      :error="failed"
      :empty="!loading && !failed && !messages.length"
      :empty-text="filtered ? '没有符合筛选条件的消息' : '还没有消息'"
      @retry="loadFirst"
    >
      <div ref="messageBox" class="message-box" @scroll.passive="onScroll">
        <button v-if="!finished" type="button" class="history-hint" :disabled="loadingMore" @click="loadMore">
          {{ loadingMore ? '加载中…' : '查看更早消息' }}
        </button>

        <template v-for="(message, index) in messages" :key="message.id">
          <div v-if="showTimeSplit(index)" class="time-split">{{ formatChatTime(message.createdAt) }}</div>
          <div v-if="message.messageType === 'recalled'" class="recall-split">
            {{ recallText(nameOf(message), isMine(message)) }}
          </div>
          <ChatBubble
            v-else
            :message="message"
            :mine="isMine(message)"
            :show-name="isGroup"
            :name="nameOf(message)"
            :avatar="avatarOf(message)"
            :initial="initialOf(message)"
            :image-url="imageUrls[message.id]"
            :image-failed="imageFailed[message.id] === true"
            :voice-busy="voiceBusyId === message.id"
            :voice-playing="playingVoiceId === message.id"
            :can-recall="recallable(message)"
            :quote-text="quoteTextOf(message)"
            @download="downloadFile"
            @play-voice="toggleVoice"
            @retry-image="retryImage"
            @recall="recall"
            @quote="startQuote"
          />
          <button
            v-if="message.id === aiRetrySourceId"
            type="button"
            class="ai-retry"
            :disabled="aiRetrying"
            @click="retryAi(message)"
          >
            {{ aiRetrying ? '正在重新生成…' : 'AI 回复失败，点此重试' }}
          </button>
        </template>
      </div>
    </StateBlock>

    <div class="composer">
      <input ref="imageInput" hidden type="file" accept="image/*" @change="sendUpload($event, 'image')" />
      <input ref="fileInput" hidden type="file" @change="sendUpload($event, 'file')" />
      <div v-if="quotedId" class="quote-strip">
        <van-icon name="share-o" class="quote-strip-icon" />
        <span class="quote-strip-text">{{ quotedText }}</span>
        <button type="button" class="quote-strip-cancel" aria-label="取消引用" @click="cancelQuote">
          <van-icon name="cross" />
        </button>
      </div>
      <div v-if="voicePhase === 'idle'" class="send-row">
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
        <button type="button" class="tool-btn" aria-label="录制语音" @click="startVoice">
          <van-icon name="audio" />
        </button>
        <button type="button" class="send-btn" :disabled="!draft.trim() || sending" @click="send">发送</button>
      </div>
      <div v-else class="voice-row">
        <span class="voice-rec-dot" />
        <span class="voice-counter">{{ voiceCounterText }}</span>
        <div class="voice-ops">
          <button type="button" class="voice-btn" :disabled="voicePhase === 'uploading'" @click="cancelVoice">取消</button>
          <button
            type="button"
            class="voice-btn voice-btn--primary"
            :disabled="voicePhase === 'uploading'"
            @click="stopVoiceRecording"
          >
            {{ voicePhase === 'uploading' ? '发送中…' : '发送' }}
          </button>
        </div>
      </div>
    </div>

    <van-popup v-model:show="membersPopup" position="bottom" round :style="{ maxHeight: '62%' }">
      <div class="members-panel">
        <div class="members-head">
          <b>会话成员</b>
          <span class="members-count">{{ members.length }} 人{{ canManage ? ' · 点成员可移出' : '' }}</span>
        </div>
        <div v-if="members.length" class="member-grid">
          <button
            v-if="canManage"
            type="button"
            class="member-cell member-invite"
            @click="openInvite"
          >
            <span class="member-avatar member-invite-plus"><van-icon name="plus" /></span>
            <span class="member-name">邀请</span>
          </button>
          <div
            v-for="member in members"
            :key="member.userId"
            class="member-cell"
            :class="{ 'member-cell--action': canRemoveMember(member, session, canManage) }"
            @click="onMemberTap(member)"
          >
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

    <van-popup v-model:show="invitePopup" position="bottom" round :style="{ height: '78%' }">
      <div class="invite-panel">
        <div class="invite-head">
          <b>邀请成员</b>
          <van-button size="small" type="primary" :loading="inviting" :disabled="!inviteSelected.length" @click="submitInvite">
            邀请{{ inviteSelected.length ? ` ${inviteSelected.length} 人` : '' }}
          </van-button>
        </div>
        <p class="invite-hint">
          {{ inviteFull ? `单个群聊最多 ${GROUP_MEMBER_LIMIT} 人，当前成员已满` : '从通讯录中选择，已在群内的联系人不会重复邀请' }}
        </p>
        <van-loading v-if="friendsLoading" class="invite-loading" size="20" text="加载联系人" />
        <van-checkbox-group v-else-if="inviteList.length" v-model="inviteSelected">
          <van-cell-group>
            <van-cell
              v-for="friend in inviteList"
              :key="friend.userId"
              clickable
              :title="friend.nickname || friend.name || friend.account"
              :label="`@${friend.account}`"
              @click="toggleInvite(friend.userId)"
            >
              <template #icon>
                <van-image
                  v-if="friend.avatar"
                  class="invite-avatar"
                  round
                  width="32"
                  height="32"
                  fit="cover"
                  :src="friend.avatar"
                />
                <span v-else class="member-avatar avatar-fb invite-avatar">
                  {{ (friend.nickname || friend.name || friend.account).slice(0, 1) }}
                </span>
              </template>
              <template #right-icon>
                <van-checkbox :name="friend.userId" @click.stop />
              </template>
            </van-cell>
          </van-cell-group>
        </van-checkbox-group>
        <p v-else class="members-empty">{{ friendsLoaded ? '没有可邀请的联系人' : '加载失败，请稍后再试' }}</p>
      </div>
    </van-popup>

    <van-popup v-model:show="filterPopup" position="bottom" round :style="{ maxHeight: '70%' }">
      <div class="filter-panel">
        <div class="filter-head">
          <b>筛选历史消息</b>
          <span class="filter-ops">
            <button type="button" class="filter-reset" @click="resetFilter">重置</button>
            <van-button size="small" type="primary" @click="applyFilter">完成</van-button>
          </span>
        </div>
        <van-cell-group>
          <van-cell title="消息类型" :value="filterTypeTextOf(filterType)" is-link @click="typePickerPopup = true" />
          <van-cell title="开始日期" :value="filterStart || '不限'" is-link @click="openStartPicker" />
          <van-cell title="结束日期" :value="filterEnd || '不限'" is-link @click="openEndPicker" />
        </van-cell-group>
        <p class="filter-hint">
          日期按整天计（含当日），按消息时间筛选；生效期间新消息也按同一条件入列，起止填反会自动对调。
        </p>
      </div>
    </van-popup>

    <van-popup v-model:show="typePickerPopup" position="bottom" round>
      <van-picker
        :columns="messageTypeFilterOptions"
        :model-value="[filterType]"
        title="消息类型"
        @cancel="typePickerPopup = false"
        @confirm="onTypeConfirm"
      />
    </van-popup>

    <van-popup v-model:show="startPickerPopup" position="bottom" round>
      <van-date-picker
        v-model="startDateValue"
        title="开始日期"
        :min-date="FILTER_MIN_DATE"
        :max-date="new Date()"
        @cancel="startPickerPopup = false"
        @confirm="onStartConfirm"
      />
    </van-popup>

    <van-popup v-model:show="endPickerPopup" position="bottom" round>
      <van-date-picker
        v-model="endDateValue"
        title="结束日期"
        :min-date="FILTER_MIN_DATE"
        :max-date="new Date()"
        @cancel="endPickerPopup = false"
        @confirm="onEndConfirm"
      />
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

/* 筛选生效时图标转主色，与下方生效条共同构成可见状态 */
.nav-op--on {
  color: var(--h5-primary);
}

/* 筛选生效条：浅底只取品牌浅色系，正文仍用主文字色保证 12px 小字可读 */
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-sm);
  padding: 6px var(--h5-gap-lg);
  background: var(--h5-primary-soft);
  color: var(--h5-text);
  font-size: 12px;
  line-height: 18px;
}

.filter-bar-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

button.filter-bar-reset {
  position: relative;
  flex: none;
  padding: 2px 8px;
  border: 0;
  border-radius: var(--h5-radius-btn);
  background: transparent;
  color: var(--h5-primary);
  font-size: 12px;
  line-height: 18px;
}

.filter-bar-reset::after {
  content: '';
  position: absolute;
  inset: -12px -6px;
}

.filter-bar-reset:active {
  opacity: 0.7;
}

.message-box {
  flex: 1;
  min-height: 0;
  padding: var(--h5-gap-sm) 0 var(--h5-gap-md);
  overflow-y: auto;
}

/* 补历史入口做成描边胶囊：页面底色与 --h5-fill 明度差太小，浅底会看不清边界 */
.history-hint {
  display: block;
  margin: 0 auto var(--h5-gap-sm);
  padding: 5px var(--h5-gap-md);
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-btn);
  background: var(--h5-card);
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

/* 时间分隔：居中细字，两侧留出头像通道 */
.time-split {
  padding: 0 var(--h5-gap-xl) var(--h5-gap-sm);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}

/* 撤回提示：与时间分隔同级的居中灰条，不带气泡，正文已被服务端清空 */
.recall-split {
  padding: 0 var(--h5-gap-xl) var(--h5-gap-sm);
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

/* 引用草稿条：贴在输入区上方，左侧竖线与气泡引用条同语汇，右侧热区外扩的取消钮 */
.quote-strip {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  margin: var(--h5-gap-sm) var(--h5-gap-md) 0;
  padding: 6px 10px;
  border-left: 2px solid var(--h5-primary);
  border-radius: var(--h5-radius-chip);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.quote-strip-icon {
  flex: none;
  color: var(--h5-primary);
  font-size: 14px;
}

.quote-strip-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

button.quote-strip-cancel {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  margin-left: auto;
  padding: 4px;
  border: 0;
  background: transparent;
  color: var(--h5-text-tertiary);
  font-size: 14px;
}

.quote-strip-cancel::after {
  content: '';
  position: absolute;
  inset: -12px -8px;
}

.quote-strip-cancel:active {
  color: var(--h5-text-secondary);
}

.send-row {
  display: flex;
  align-items: flex-end;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

/* 附件与语音入口取图标色块语汇：圆角方形 + 中性填充，不铺渐变与阴影 */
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
  border-radius: var(--h5-radius-magnet);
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

.tool-btn:disabled {
  color: var(--h5-text-tertiary);
}

.input-shell {
  flex: 1;
  min-width: 0;
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill);
}

.input-shell :deep(.van-field) {
  --van-cell-vertical-padding: 6px;
  --van-cell-horizontal-padding: var(--h5-gap-md);

  padding: 0;
  background: transparent;
}

.input-shell :deep(.van-field__body) {
  padding: var(--h5-gap-xs) var(--h5-gap-md);
}

.send-btn {
  position: relative;
  flex: none;
  min-width: 60px;
  height: 32px;
  padding: 0 var(--h5-gap-md);
  border: 0;
  border-radius: var(--h5-radius-btn);
  background: var(--h5-primary);
  color: var(--h5-on-cover);
  font-size: 14px;
}

.send-btn:disabled {
  background: var(--h5-border);
  color: var(--h5-text-tertiary);
}

/* 录音进行中临时替换发送行：状态在左、操作在右，单手拇指可达 */
.voice-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-height: 48px;
  padding: var(--h5-gap-sm) var(--h5-gap-md);
}

.voice-rec-dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--h5-danger);
  animation: voice-pulse 1s ease-in-out infinite;
}

@keyframes voice-pulse {
  50% {
    opacity: 0.35;
  }
}

.voice-counter {
  color: var(--h5-text-secondary);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.voice-ops {
  display: flex;
  margin-left: auto;
  gap: var(--h5-gap-sm);
}

.voice-btn {
  position: relative;
  padding: 6px 14px;
  border: 0;
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 14px;
  line-height: 20px;
}

.voice-btn::after {
  content: '';
  position: absolute;
  inset: -8px -6px;
}

.voice-btn--primary {
  background: var(--h5-primary);
  color: var(--h5-on-cover);
}

.voice-btn:disabled {
  opacity: 0.5;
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
  line-height: 24px;
}

/* 三个底部面板的标题同一档：16px/600，不用 <b> 默认的 700 */
.members-head b,
.invite-head b,
.filter-head b {
  font-weight: 600;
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

/* 邀请入口做成网格首格，与成员格同尺寸，保持每行五列的节奏 */
button.member-invite {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
}

.member-invite-plus {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--h5-border);
  border-radius: 50%;
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 18px;
}

.member-invite:active .member-invite-plus {
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
}

/* 只有真的可移出才给按压反馈，避免看起来所有成员格都能点 */
.member-cell--action:active {
  background: var(--h5-fill);
}

.invite-panel {
  height: 100%;
  padding: var(--h5-gap-lg) 0 calc(var(--h5-gap-xl) + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.invite-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 16px;
  line-height: 24px;
}

.invite-hint {
  margin: 0;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-md);
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.invite-loading {
  padding: var(--h5-gap-xl) 0;
  text-align: center;
}

.invite-avatar {
  flex: none;
  margin-right: var(--h5-gap-md);
}

.filter-panel {
  padding: var(--h5-gap-lg) 0 calc(var(--h5-gap-lg) + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.filter-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--h5-gap-lg) var(--h5-gap-sm);
  font-size: 16px;
  line-height: 24px;
}

.filter-ops {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

button.filter-reset {
  padding: 4px 10px;
  border: 0;
  border-radius: var(--h5-radius-btn);
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.filter-reset:active {
  opacity: 0.7;
}

.filter-panel :deep(.van-cell__value) {
  color: var(--h5-text-tertiary);
}

.filter-hint {
  margin: 0;
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

/* AI 失败重试入口：来源消息总在「我」这一侧，右对齐贴着它下方；文字按钮，热区外扩补足 44px */
.ai-retry {
  position: relative;
  display: block;
  margin: 0 44px var(--h5-gap-sm);
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--h5-primary);
  font-size: 12px;
  line-height: 18px;
  text-align: right;
}

.ai-retry::after {
  content: '';
  position: absolute;
  inset: -13px 0;
}

.ai-retry:disabled {
  color: var(--h5-text-tertiary);
}
</style>
