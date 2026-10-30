<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ChatLineSquare, Close, RefreshLeft, Setting } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import ChatAiPanel from './ChatAiPanel.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserPickerDialog from '@/components/UserPickerDialog.vue';
import * as chatHub from '@/api/chatHub';
import {
  addMember,
  createGroup,
  createPrivate,
  createRoom,
  downloadAttachment,
  getMembers,
  getMessages,
  getRooms,
  getSessions,
  getSettings,
  hideSession,
  joinRoom,
  leaveSession,
  markRead,
  recallMessage,
  removeMember,
  sendMessage,
  syncMessages,
  updateGroup,
  updateMyNickname,
  updateSettings,
} from '@/api/modules/chat';
import * as storageApi from '@/api/modules/storage';
import {
  advanceCursor,
  hasSequenceGap,
  maxChangeSequence,
  mergeMessages,
  shouldContinueSync,
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
  SYNC_TRUNCATED_TEXT,
} from '@/utils/chatSync';
import { useAuthStore } from '@/stores/auth';
import type {
  ChatMemberDto,
  ChatMessageDto,
  ChatRoomDto,
  ChatSessionDto,
  ChatSessionSettingsDto,
} from '@/types/chat';

const PAGE_SIZE = 30;

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

const sessions = ref<ChatSessionDto[]>([]);
const sessionsLoading = ref(true);
const activeId = ref('');
const messages = ref<ChatMessageDto[]>([]);
const totalCount = ref(0);
const loadingMessages = ref(false);
/** 补拉游标（changeSequence），0 表示尚未建立基线 */
const syncCursor = ref(0);
const members = ref<ChatMemberDto[]>([]);
const membersVisible = ref(false);
const composerText = ref('');
const sending = ref(false);
const uploading = ref(false);
const imageInput = ref<HTMLInputElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const imageUrls = ref<Record<string, string>>({});

const scrollEl = ref<HTMLElement | null>(null);

const roomsVisible = ref(false);
const pickerVisible = ref(false);
const rooms = ref<ChatRoomDto[]>([]);
const roomsLoading = ref(false);
const roomsKeywordInput = ref('');
const roomsKeyword = ref('');

const replyingMessage = ref<ChatMessageDto | null>(null);
const settingsVisible = ref(false);
const sessionSettings = ref<ChatSessionSettingsDto>({ isTop: false, isMuted: false });
const groupNameInput = ref('');
const myNicknameInput = ref('');

const activeSession = computed(() => sessions.value.find((session) => session.id === activeId.value) ?? null);
const canAddMember = computed(
  () => activeSession.value?.type === 'group' && activeSession.value?.ownerId === auth.userId,
);
const canManageMembers = computed(
  () => activeSession.value?.type === 'group' && activeSession.value?.ownerId === auth.userId,
);
const hasMore = computed(() => messages.value.length < totalCount.value);

const sortedSessions = computed(() => {
  return [...sessions.value].sort((a, b) => {
    if (a.isTop && !b.isTop) return -1;
    if (!a.isTop && b.isTop) return 1;
    return 0;
  });
});

function canRecall(message: ChatMessageDto): boolean {
  if (message.messageType === 'system' || message.messageType === 'recall') return false;
  const createdAt = new Date(message.createdAt).getTime();
  const now = Date.now();
  return now - createdAt < 120 * 1000;
}

function startReply(message: ChatMessageDto) {
  replyingMessage.value = message;
}

function cancelReply() {
  replyingMessage.value = null;
}

async function handleRecall(message: ChatMessageDto) {
  if (!activeSession.value) return;
  try {
    await ElMessageBox.confirm('确定撤回这条消息吗？', '撤回消息', {
      type: 'warning',
      confirmButtonText: '撤回',
      cancelButtonText: '取消',
    });
    const updated = await recallMessage(activeSession.value.id, message.id);
    const idx = messages.value.findIndex((m) => m.id === message.id);
    if (idx !== -1) {
      messages.value[idx] = updated;
    }
    if (typeof updated.changeSequence === 'number') {
      syncCursor.value = Math.max(syncCursor.value, updated.changeSequence);
    }
    ElMessage.success('已撤回消息');
  } catch {
    // 取消
  }
}

async function openSettings() {
  if (!activeSession.value) return;
  try {
    sessionSettings.value = await getSettings(activeSession.value.id);
  } catch {
    sessionSettings.value = {
      isTop: activeSession.value.isTop ?? false,
      isMuted: activeSession.value.isMuted ?? false,
    };
  }
  groupNameInput.value = activeSession.value.name || '';
  const me = members.value.find((m) => m.userId === auth.userId);
  myNicknameInput.value = me?.nickname || '';
  settingsVisible.value = true;
}

async function saveSettings() {
  if (!activeSession.value) return;
  try {
    await updateSettings(activeSession.value.id, sessionSettings.value);
    activeSession.value.isTop = sessionSettings.value.isTop;
    activeSession.value.isMuted = sessionSettings.value.isMuted;
    ElMessage.success('设置已更新');
  } catch {
    ElMessage.error('更新设置失败');
  }
}

async function saveGroupName() {
  if (!activeSession.value || !groupNameInput.value.trim()) return;
  try {
    await updateGroup(activeSession.value.id, { name: groupNameInput.value.trim() });
    activeSession.value.name = groupNameInput.value.trim();
    ElMessage.success('群聊名称已更新');
  } catch {
    ElMessage.error('更新群聊名称失败');
  }
}

async function saveMyNickname() {
  if (!activeSession.value) return;
  try {
    await updateMyNickname(activeSession.value.id, myNicknameInput.value.trim());
    await loadMembers(activeSession.value.id);
    ElMessage.success('本群昵称已保存');
  } catch {
    ElMessage.error('保存昵称失败');
  }
}

async function handleHideSession() {
  if (!activeSession.value) return;
  try {
    await ElMessageBox.confirm('隐藏后收到新消息会自动恢复。确定隐藏该会话吗？', '隐藏会话', {
      type: 'warning',
      confirmButtonText: '隐藏',
      cancelButtonText: '取消',
    });
    const sessionId = activeSession.value.id;
    await hideSession(sessionId);
    settingsVisible.value = false;
    activeId.value = '';
    messages.value = [];
    await loadSessions();
    ElMessage.success('会话已隐藏');
  } catch {
    // 取消
  }
}

const TYPE_LABELS: Record<string, string> = { private: '私聊', group: '群聊', room: '聊天室' };

function typeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type;
}

function sessionName(session: ChatSessionDto): string {
  return session.name || '未命名会话';
}

function previewText(session: ChatSessionDto): string {
  const last = session.lastMessage;
  if (!last) return '暂无消息';
  if (last.messageType === 'image') return '[图片]';
  if (last.messageType === 'file') return '[文件]';
  return last.content || '';
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : `${value}`;
}

function formatChatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`;
}

function avatarColor(id: string): string {
  let hash = 0;
  for (const ch of id) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  }
  return `hsl(${hash}, 55%, 60%)`;
}

function avatarStyle(id: string): Record<string, string> {
  return { background: avatarColor(id) };
}

function displayNameOf(message: ChatMessageDto): string {
  return message.senderName || '用户';
}

function quotedMessage(message: ChatMessageDto): ChatMessageDto | undefined {
  if (!message.replyMessageId) return undefined;
  return messages.value.find((item) => item.id === message.replyMessageId);
}

// ---- 会话列表 ----
async function loadSessions() {
  sessionsLoading.value = true;
  try {
    sessions.value = await getSessions();
  } finally {
    sessionsLoading.value = false;
  }
}

function moveSessionToTop(session: ChatSessionDto) {
  sessions.value = [session, ...sessions.value.filter((item) => item.id !== session.id)];
}

async function markSessionRead(session: ChatSessionDto | undefined, messageId?: string) {
  if (!session) return;
  const targetId = messageId ?? session.lastMessage?.id;
  if (!targetId) return;
  try {
    await markRead(session.id, targetId);
    session.unreadCount = 0;
  } catch {
    // 已读标记失败不阻塞聊天
  }
}

// ---- 消息加载 ----
function scrollToBottom() {
  const el = scrollEl.value;
  if (el) el.scrollTop = el.scrollHeight;
}

function imageUrl(message: ChatMessageDto): string {
  if (imageUrls.value[message.id]) return imageUrls.value[message.id];
  return message.fileUrl && !message.fileUrl.startsWith('/api/') ? message.fileUrl : '';
}

async function hydrateImages(rows: ChatMessageDto[]) {
  const targets = rows.filter((message) =>
    message.messageType === 'image' &&
    message.fileUrl?.startsWith('/api/') &&
    !imageUrls.value[message.id]);
  await Promise.all(targets.map(async (message) => {
    try {
      const blob = await downloadAttachment(message.fileUrl!);
      imageUrls.value[message.id] = URL.createObjectURL(blob);
    } catch {
      // 单张图片加载失败不影响会话继续使用。
    }
  }));
}

function isNearBottom(): boolean {
  const el = scrollEl.value;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 120;
}

async function loadMessages(sessionId: string, page: number, initial: boolean) {
  loadingMessages.value = true;
  try {
    const result = await getMessages(sessionId, page, PAGE_SIZE);
    const ordered = [...result.items].reverse();
    if (initial) {
      messages.value = ordered;
      void hydrateImages(ordered);
      await nextTick();
      scrollToBottom();
    } else {
      const el = scrollEl.value;
      const previousHeight = el?.scrollHeight ?? 0;
      messages.value = [...ordered, ...messages.value];
      void hydrateImages(ordered);
      await nextTick();
      if (el) el.scrollTop = el.scrollHeight - previousHeight;
    }
    totalCount.value = result.totalCount;
    syncCursor.value = Math.max(syncCursor.value, maxChangeSequence(messages.value));
  } finally {
    loadingMessages.value = false;
  }
}

function loadOlder() {
  if (!activeSession.value || loadingMessages.value) return;
  // 服务端按时间倒序：已从第 1 页连续加载 N 条，下一页序号按条数推算
  const nextPage = Math.floor(messages.value.length / PAGE_SIZE) + 1;
  void loadMessages(activeSession.value.id, nextPage, false);
}

async function syncActiveMessages() {
  const sessionId = activeId.value;
  if (!sessionId || !messages.value.length) return;
  // 撤回只抬高 changeSequence、不改 sequence，游标必须按 changeSequence 取
  let cursor = Math.max(syncCursor.value, maxChangeSequence(messages.value));
  if (cursor <= 0) return;
  let round = 0;
  let truncated = false;
  try {
    while (round < SYNC_MAX_ROUNDS) {
      const res = await syncMessages(sessionId, {
        afterSequence: cursor,
        afterChangeSequence: cursor,
        limit: SYNC_LIMIT,
      });
      if (activeId.value !== sessionId) return;
      if (res?.items?.length) {
        const nearBottom = isNearBottom();
        const knownIds = new Set(messages.value.map((message) => message.id));
        const addedCount = res.items.filter((message) => !knownIds.has(message.id)).length;
        messages.value = mergeMessages(messages.value, res.items);
        totalCount.value += addedCount;
        void hydrateImages(res.items);
        if (nearBottom) {
          await nextTick();
          scrollToBottom();
        }
      }
      const nextCursor = advanceCursor(cursor, res);
      const continueSync = shouldContinueSync(cursor, nextCursor, res);
      cursor = nextCursor;
      syncCursor.value = Math.max(syncCursor.value, nextCursor);
      round += 1;
      if (!continueSync) break;
      // 打满上限仍有剩余：游标照常前进，避免下次重复拉同一批
      truncated = res.hasMore;
    }
    if (truncated) ElMessage.info(SYNC_TRUNCATED_TEXT);
  } catch {
    // 增量同步异常不打断正常交互；游标保持补拉前的值
  }
}

// ---- 会话切换 ----
async function openSession(session: ChatSessionDto) {
  if (activeId.value === session.id) {
    void markSessionRead(session);
    return;
  }
  if (activeId.value) {
    void chatHub.leaveSession(activeId.value);
  }
  activeId.value = session.id;
  messages.value = [];
  totalCount.value = 0;
  syncCursor.value = 0;
  membersVisible.value = false;
  try {
    await chatHub.joinSession(session.id);
  } catch {
    // Hub 未连接时仅走 HTTP，收不到实时推送
  }
  await loadMessages(session.id, 1, true);
  void loadMembers(session.id);
  if (session.unreadCount > 0) {
    await markSessionRead(session);
  }
}

async function loadMembers(sessionId: string) {
  try {
    members.value = await getMembers(sessionId);
  } catch {
    members.value = [];
  }
}

// ---- 发送 ----
async function handleSend() {
  if (!activeSession.value || sending.value) return;
  const content = composerText.value.trim();
  if (!content) return;
  sending.value = true;
  try {
    const message = await sendMessage(activeSession.value.id, {
      messageType: 'text',
      content,
      replyMessageId: replyingMessage.value?.id || null,
    });
    appendMessage(message);
    composerText.value = '';
    replyingMessage.value = null;
    await nextTick();
    scrollToBottom();
  } finally {
    sending.value = false;
  }
}

async function handleUpload(event: Event, messageType: 'image' | 'file') {
  if (!activeSession.value || uploading.value) return;
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  uploading.value = true;
  try {
    const uploaded = await storageApi.uploadFile(file, false);
    const message = await sendMessage(activeSession.value.id, {
      messageType,
      content: file.name,
      fileUrl: uploaded.contentUrl,
      replyMessageId: replyingMessage.value?.id || null,
    });
    appendMessage(message);
    replyingMessage.value = null;
    if (messageType === 'image') await hydrateImages([message]);
    await nextTick();
    scrollToBottom();
  } finally {
    uploading.value = false;
  }
}

async function handleDownload(message: ChatMessageDto) {
  if (!message.fileUrl) return;
  if (!message.fileUrl.startsWith('/api/')) {
    window.open(message.fileUrl, '_blank', 'noopener');
    return;
  }

  const blob = await downloadAttachment(message.fileUrl);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = message.content || '附件';
  anchor.click();
  URL.revokeObjectURL(url);
}

function appendMessage(message: ChatMessageDto) {
  if (messages.value.some((item) => item.id === message.id)) return;
  messages.value.push(message);
  totalCount.value += 1;
  if (typeof message.changeSequence === 'number') {
    syncCursor.value = Math.max(syncCursor.value, message.changeSequence);
  }
}

function onComposerKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    void handleSend();
  }
}

// ---- 实时接收 ----
async function handleIncoming(message: ChatMessageDto) {
  const session = sessions.value.find((item) => item.id === message.sessionId);
  if (session) {
    session.lastMessage = message;
    moveSessionToTop(session);
    if (message.sessionId !== activeId.value) {
      session.unreadCount += 1;
      return;
    }
  }
  if (message.sessionId !== activeId.value) return;
  // 推送跳号说明中间有变更没收到（含撤回），就地补拉
  if (hasSequenceGap(syncCursor.value, message)) {
    void syncActiveMessages();
  }
  const nearBottom = isNearBottom();
  appendMessage(message);
  if (message.messageType === 'image') void hydrateImages([message]);
  if (message.senderId === auth.userId || nearBottom) {
    await nextTick();
    scrollToBottom();
  }
  if (message.senderId !== auth.userId) {
    await markSessionRead(session, message.id);
  }
}

// ---- 新建 / 加入 / 退出 ----
const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function openById(sessionId: string) {
  await loadSessions();
  const session = sessions.value.find((item) => item.id === sessionId);
  if (session) {
    await openSession(session);
  }
}

async function handleCreate(command: string) {
  try {
    if (command === 'rooms') {
      openRooms();
      return;
    }
    if (command === 'room') {
      const { value } = await ElMessageBox.prompt('聊天室名称', '创建聊天室', { inputPattern: /\S+/, inputErrorMessage: '请输入名称' });
      const id = await createRoom({ name: value.trim(), avatar: null });
      ElMessage.success('已创建');
      await openById(id);
      return;
    }
    if (command === 'room-join') {
      const { value } = await ElMessageBox.prompt('聊天室会话 ID（Guid）', '加入聊天室', {
        inputPattern: GUID_PATTERN,
        inputErrorMessage: '请输入正确的会话 ID',
      });
      await joinRoom(value.trim());
      ElMessage.success('已加入');
      await openById(value.trim());
      return;
    }
    if (command === 'group') {
      const { value } = await ElMessageBox.prompt('群聊名称', '创建群聊', { inputPattern: /\S+/, inputErrorMessage: '请输入名称' });
      const id = await createGroup({ name: value.trim(), avatar: null, memberIds: [] });
      ElMessage.success('已创建，可在成员面板添加成员');
      await openById(id);
      return;
    }
    if (command === 'private') {
      pickerVisible.value = true;
      return;
    }
  } catch {
    // 用户取消输入
  }
}

// 选人后直接起会话，替代过去手填 Guid 的入口
async function handlePickUser(userId: string) {
  const id = await createPrivate(userId);
  await openById(id);
}

// ---- 房间发现 ----
async function loadRooms() {
  roomsLoading.value = true;
  try {
    const page = await getRooms({ pageIndex: 1, pageSize: 50, keyword: roomsKeyword.value || undefined });
    rooms.value = page.items;
  } finally {
    roomsLoading.value = false;
  }
}

function openRooms() {
  roomsKeywordInput.value = roomsKeyword.value;
  roomsVisible.value = true;
  void loadRooms();
}

function searchRooms() {
  roomsKeyword.value = roomsKeywordInput.value.trim();
  void loadRooms();
}

/** JoinRoom 幂等（已是成员静默返回），先 join 再打开即可 */
async function enterRoom(room: ChatRoomDto) {
  await joinRoom(room.id);
  roomsVisible.value = false;
  await openById(room.id);
}

function goRoomBoard(room: ChatRoomDto) {
  if (room.bizType === 'forum_board' && room.bizId) {
    router.push(`/forum/board/${room.bizId}`);
  }
}

async function handleLeave() {
  if (!activeSession.value) return;
  try {
    await ElMessageBox.confirm('退出后将不再接收该会话消息。确定退出吗？', '退出会话', {
      type: 'warning',
      confirmButtonText: '退出',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  const sessionId = activeSession.value.id;
  await leaveSession(sessionId);
  void chatHub.leaveSession(sessionId);
  activeId.value = '';
  messages.value = [];
  totalCount.value = 0;
  members.value = [];
  await loadSessions();
  ElMessage.success('已退出会话');
}

async function handleAddMember() {
  if (!activeSession.value) return;
  try {
    const { value } = await ElMessageBox.prompt('成员用户 ID（Guid）', '添加成员', {
      inputPattern: GUID_PATTERN,
      inputErrorMessage: '请输入正确的用户 ID',
    });
    await addMember(activeSession.value.id, value.trim());
    ElMessage.success('已添加');
    activeSession.value.memberCount += 1;
    await loadMembers(activeSession.value.id);
  } catch {
    // 用户取消输入
  }
}

async function handleRemoveMember(member: ChatMemberDto) {
  if (!activeSession.value) return;
  try {
    await ElMessageBox.confirm(
      `确定将成员「${member.nickname || member.name || '此用户'}」移出群聊吗？`,
      '移出群成员',
      {
        type: 'warning',
        confirmButtonText: '确定移出',
        cancelButtonText: '取消',
      },
    );
    await removeMember(activeSession.value.id, member.userId);
    ElMessage.success('已移出该成员');
    if (activeSession.value.memberCount > 1) {
      activeSession.value.memberCount -= 1;
    }
    await loadMembers(activeSession.value.id);
  } catch {
    // 取消
  }
}

function handleVisibilityChange() {
  // 后台休眠期间推送会断，没有打开会话时角标同样会过期，补拉不能只挂在 activeId 上
  if (document.visibilityState !== 'visible') return;
  if (activeId.value) {
    void syncActiveMessages();
  }
  void loadSessions();
}

// ---- 生命周期 ----
onMounted(async () => {
  await loadSessions();
  try {
    await chatHub.ensureStarted();
  } catch {
    // Hub 不可用时页面仍可用，仅无实时推送
  }
  chatHub.onMessageCreated((message) => void handleIncoming(message));
  chatHub.onReconnected(async () => {
    if (activeId.value) {
      await chatHub.joinSession(activeId.value);
      await syncActiveMessages();
    }
    await loadSessions();
  });
  document.addEventListener('visibilitychange', handleVisibilityChange);
  void autoOpenFromQuery();
});

/** 支持 /chat?session=<id> 从论坛版块等入口直达；未加入时先 join */
async function autoOpenFromQuery() {
  const sessionId = typeof route.query.session === 'string' ? route.query.session : '';
  if (!sessionId) return;
  if (!sessions.value.some((item) => item.id === sessionId)) {
    try {
      await joinRoom(sessionId);
    } catch {
      // 非聊天室或不存在等错误：提示后停留在会话列表
      ElMessage.warning('无法打开目标会话');
      return;
    }
    await loadSessions();
  }
  const session = sessions.value.find((item) => item.id === sessionId);
  if (session) {
    await openSession(session);
    router.replace({ path: '/chat' });
  }
}

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  Object.values(imageUrls.value).forEach((url) => URL.revokeObjectURL(url));
  if (activeId.value) {
    void chatHub.leaveSession(activeId.value);
  }
  void chatHub.stop();
});
</script>

<template>
  <PageContainer>
    <div class="chat-layout">
      <aside class="session-panel">
        <div class="panel-head">
          <h2>聊天</h2>
          <el-dropdown trigger="click" @command="handleCreate">
            <el-button type="primary" size="small">新建</el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="rooms">发现房间</el-dropdown-item>
                <el-dropdown-item command="room">创建聊天室</el-dropdown-item>
                <el-dropdown-item command="room-join">加入聊天室</el-dropdown-item>
                <el-dropdown-item command="group">创建群聊</el-dropdown-item>
                <el-dropdown-item command="private">发起私聊</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>

        <StateLoading v-if="sessionsLoading" :rows="4" />
        <StateEmpty v-else-if="!sessions.length" description="暂无会话，点「新建」开始" />
        <ul v-else class="session-list">
          <li
            v-for="session in sortedSessions"
            :key="session.id"
            class="session-item"
            :class="{ active: session.id === activeId, 'is-top': session.isTop }"
            @click="openSession(session)"
          >
            <img v-if="session.avatar" class="session-avatar" :src="session.avatar" :alt="sessionName(session)" />
            <span v-else class="session-avatar avatar-fallback" :style="avatarStyle(session.id)">
              {{ sessionName(session).slice(0, 1).toUpperCase() }}
            </span>
            <div class="session-main">
              <div class="session-line">
                <span class="session-name">
                  <span v-if="session.isTop" class="pin-tag">[顶]</span>
                  {{ sessionName(session) }}
                </span>
                <span v-if="session.type === 'room' && session.onlineCount > 0" class="session-online">
                  {{ session.onlineCount }} 在线
                </span>
                <span class="session-time">{{ session.lastMessage ? formatChatTime(session.lastMessage.createdAt) : '' }}</span>
              </div>
              <div class="session-line">
                <span class="session-preview">{{ previewText(session) }}</span>
                <span v-if="session.unreadCount > 0" class="unread-badge">
                  {{ session.unreadCount > 99 ? '99+' : session.unreadCount }}
                </span>
              </div>
            </div>
          </li>
        </ul>
      </aside>

      <section class="chat-panel">
        <StateEmpty v-if="!activeSession" description="选择左侧会话开始聊天" />
        <template v-else>
          <header class="chat-head">
            <div class="chat-head-info">
              <h3 class="chat-title">
                {{ sessionName(activeSession) }}
                <span class="type-tag">{{ typeLabel(activeSession.type) }}</span>
                <span v-if="activeSession.isTop" class="pinned-tag">已置顶</span>
              </h3>
              <span v-if="activeSession.type !== 'private'" class="chat-sub">
                {{ activeSession.memberCount }} 人 · {{ activeSession.onlineCount }} 在线
              </span>
            </div>
            <div class="chat-head-actions">
              <el-button size="small" @click="membersVisible = !membersVisible">成员</el-button>
              <el-button size="small" @click="openSettings">
                <el-icon><Setting /></el-icon>
                <span>设置</span>
              </el-button>
              <el-button size="small" type="danger" plain @click="handleLeave">退出</el-button>
            </div>
          </header>

          <ChatAiPanel v-if="activeSession.type === 'private'" :key="activeId" :session-id="activeId" @reply-complete="syncActiveMessages" />
          <div v-if="membersVisible" class="member-bar">
            <div v-for="member in members" :key="member.userId" class="member-chip">
              <span class="member-avatar-wrap">
                <img v-if="member.avatar" class="member-avatar" :src="member.avatar" alt="" />
                <span v-else class="member-avatar avatar-fallback" :style="avatarStyle(member.userId)">
                  {{ (member.nickname || member.name || '用户').slice(0, 1).toUpperCase() }}
                </span>
                <i class="online-dot" :class="{ on: member.isOnline }" />
              </span>
              <span class="member-name">{{ member.nickname || member.name || '用户' }}</span>
              <span v-if="member.role === 'owner'" class="owner-tag">主</span>
              <button
                v-if="canManageMembers && member.userId !== auth.userId"
                type="button"
                class="kick-btn"
                title="移出群聊"
                @click.stop="handleRemoveMember(member)"
              >
                ✕
              </button>
            </div>
            <el-button v-if="canAddMember" size="small" link type="primary" @click="handleAddMember">+ 添加成员</el-button>
          </div>

          <div ref="scrollEl" class="message-area">
            <div class="load-older">
              <el-button v-if="hasMore" size="small" link :loading="loadingMessages" @click="loadOlder">加载更早的消息</el-button>
              <span v-else-if="messages.length" class="no-more">没有更早的消息了</span>
            </div>
            <StateEmpty v-if="!messages.length && !loadingMessages" description="还没有消息，说点什么吧" />
            <template v-for="message in messages" :key="message.id">
              <div v-if="message.messageType === 'system'" class="system-line">{{ message.content }}</div>
              <div v-else-if="message.messageType === 'recall'" class="system-line">
                {{ message.senderId === auth.userId ? '你' : (message.senderName || '对方') }}撤回了一条消息
              </div>
              <div v-else class="message-row" :class="{ mine: message.senderId === auth.userId }">
                <img v-if="message.senderAvatar" class="msg-avatar" :src="message.senderAvatar" :alt="displayNameOf(message)" />
                <span v-else class="msg-avatar avatar-fallback" :style="avatarStyle(message.senderId)">
                  {{ displayNameOf(message).slice(0, 1).toUpperCase() }}
                </span>
                <div class="bubble-wrap">
                  <div v-if="message.senderId !== auth.userId" class="sender-name">{{ displayNameOf(message) }} <el-tag v-if="message.isAiGenerated" size="small">AI · {{ message.aiModelCode || '模型' }}</el-tag></div>
                  <div v-if="message.replyContent || message.replySenderName" class="quote-box">
                    回复 @{{ message.replySenderName || '用户' }}：{{ message.replyContent || '[消息]' }}
                  </div>
                  <div v-else-if="quotedMessage(message)" class="quote-box">
                    回复 @{{ displayNameOf(quotedMessage(message)!) }}：{{ quotedMessage(message)!.content || '[消息]' }}
                  </div>
                  <div class="bubble">
                    <img
                      v-if="message.messageType === 'image' && imageUrl(message)"
                      class="msg-image"
                      :src="imageUrl(message)"
                      alt=""
                    />
                    <button
                      v-else-if="message.messageType === 'file' && message.fileUrl"
                      type="button"
                      class="msg-file"
                      @click="handleDownload(message)"
                    >
                      {{ message.content || '查看附件' }}
                    </button>
                    <template v-else>{{ message.content }}</template>
                  </div>
                  <div class="msg-time">{{ formatChatTime(message.createdAt) }}</div>
                </div>

                <!-- 消息操作按钮（悬停浮现） -->
                <div class="msg-actions">
                  <el-button link size="small" title="回复此消息" @click="startReply(message)">
                    <el-icon><ChatLineSquare /></el-icon>
                  </el-button>
                  <el-button
                    v-if="message.senderId === auth.userId && canRecall(message)"
                    link
                    size="small"
                    type="danger"
                    title="撤回消息"
                    @click="handleRecall(message)"
                  >
                    <el-icon><RefreshLeft /></el-icon>
                  </el-button>
                </div>
              </div>
            </template>
          </div>

          <footer class="composer">
            <!-- 正在回复提示条 -->
            <div v-if="replyingMessage" class="replying-banner">
              <span class="replying-text">
                回复 @{{ displayNameOf(replyingMessage) }}: {{ replyingMessage.content || '[附件]' }}
              </span>
              <el-button link size="small" @click="cancelReply">
                <el-icon><Close /></el-icon>
              </el-button>
            </div>

            <input ref="imageInput" hidden type="file" accept="image/*" @change="handleUpload($event, 'image')" />
            <input ref="fileInput" hidden type="file" @change="handleUpload($event, 'file')" />
            <el-input
              v-model="composerText"
              type="textarea"
              :rows="2"
              maxlength="2000"
              resize="none"
              placeholder="输入消息，Enter 发送，Shift+Enter 换行"
              @keydown="onComposerKeydown"
            />
            <div class="composer-foot">
              <div class="composer-media">
                <el-button size="small" plain :loading="uploading" @click="imageInput?.click()">图片</el-button>
                <el-button size="small" plain :loading="uploading" @click="fileInput?.click()">文件</el-button>
              </div>
              <el-button type="primary" size="small" :loading="sending" @click="handleSend">发送</el-button>
            </div>
          </footer>
        </template>
      </section>
    </div>

    <el-dialog v-model="roomsVisible" title="发现房间" width="520px" :append-to-body="true">
      <div class="rooms-search">
        <el-input
          v-model="roomsKeywordInput"
          placeholder="搜索房间名称"
          clearable
          @keyup.enter="searchRooms"
          @clear="searchRooms"
        />
        <el-button type="primary" @click="searchRooms">搜索</el-button>
      </div>
      <StateLoading v-if="roomsLoading" :rows="4" />
      <StateEmpty v-else-if="!rooms.length" description="没有匹配的公开房间" />
      <ul v-else class="room-list">
        <li v-for="room in rooms" :key="room.id" class="room-item">
          <img v-if="room.avatar" class="room-avatar" :src="room.avatar" :alt="room.name" />
          <span v-else class="room-avatar avatar-fallback" :style="avatarStyle(room.id)">
            {{ room.name.slice(0, 1).toUpperCase() }}
          </span>
          <div class="room-main">
            <div class="room-name-row">
              <span class="room-name">{{ room.name }}</span>
              <span v-if="room.bizType === 'forum_board'" class="room-board-tag">版块</span>
            </div>
            <div class="room-meta">
              <span>{{ room.memberCount }} 成员</span>
              <span class="room-online">{{ room.onlineCount }} 在线</span>
            </div>
          </div>
          <div class="room-actions">
            <el-button
              v-if="room.bizType === 'forum_board' && room.bizId"
              size="small"
              link
              @click="goRoomBoard(room)"
            >
              去版块
            </el-button>
            <el-button type="primary" size="small" @click="enterRoom(room)">进入</el-button>
          </div>
        </li>
      </ul>
    </el-dialog>

    <UserPickerDialog v-model:visible="pickerVisible" @select="handlePickUser" />

    <!-- 会话设置抽屉 -->
    <el-drawer
      v-model="settingsVisible"
      title="会话设置"
      size="340px"
      append-to-body
    >
      <div v-if="activeSession" class="settings-drawer-content">
        <div class="drawer-header-meta">
          <img v-if="activeSession.avatar" class="drawer-avatar" :src="activeSession.avatar" alt="" />
          <span v-else class="drawer-avatar avatar-fallback" :style="avatarStyle(activeSession.id)">
            {{ sessionName(activeSession).slice(0, 1).toUpperCase() }}
          </span>
          <div class="drawer-title-info">
            <h4 class="drawer-session-name">{{ sessionName(activeSession) }}</h4>
            <span class="drawer-session-sub">{{ typeLabel(activeSession.type) }} · {{ activeSession.memberCount }} 人</span>
          </div>
        </div>

        <el-divider />

        <div class="settings-switch-row">
          <span>置顶会话</span>
          <el-switch v-model="sessionSettings.isTop" @change="saveSettings" />
        </div>
        <div class="settings-switch-row">
          <span>消息免打扰</span>
          <el-switch v-model="sessionSettings.isMuted" @change="saveSettings" />
        </div>

        <template v-if="activeSession.type === 'group'">
          <el-divider />
          <div v-if="activeSession.ownerId === auth.userId" class="settings-field-group">
            <label class="field-label">群聊名称</label>
            <div class="field-row">
              <el-input v-model="groupNameInput" size="small" />
              <el-button size="small" type="primary" plain @click="saveGroupName">保存</el-button>
            </div>
          </div>

          <div class="settings-field-group">
            <label class="field-label">我在本群的昵称</label>
            <div class="field-row">
              <el-input v-model="myNicknameInput" placeholder="专属群昵称" size="small" />
              <el-button size="small" type="primary" plain @click="saveMyNickname">保存</el-button>
            </div>
          </div>
        </template>

        <el-divider />

        <div class="settings-danger-zone">
          <el-button type="info" plain class="full-btn" @click="handleHideSession">隐藏此会话</el-button>
          <el-button v-if="activeSession.type !== 'private'" type="danger" plain class="full-btn" @click="handleLeave">退出此群聊</el-button>
        </div>
      </div>
    </el-drawer>
  </PageContainer>
</template>

<style scoped>
.chat-layout {
  display: flex;
  gap: 12px;
  height: calc(100vh - 130px);
  min-height: 480px;
}

.session-panel,
.chat-panel {
  display: flex;
  flex-direction: column;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  overflow: hidden;
}

.session-panel {
  width: 280px;
  flex-shrink: 0;
}

.chat-panel {
  flex: 1;
  min-width: 0;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.panel-head h2 {
  margin: 0;
  font-size: 16px;
  color: var(--text-primary);
}

.session-list {
  flex: 1;
  margin: 0;
  padding: 6px;
  list-style: none;
  overflow-y: auto;
}

.session-item {
  display: flex;
  gap: 10px;
  padding: 10px;
  border-radius: 8px;
  cursor: pointer;
}

.session-item:hover {
  background: var(--el-fill-color-light);
}

.session-item.active {
  background: var(--el-color-primary-light-9);
}

.session-avatar {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}

.avatar-fallback {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  user-select: none;
}

.session-main {
  flex: 1;
  min-width: 0;
}

.session-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.session-name {
  font-size: 14px;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.session-time {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-secondary);
}

.session-preview {
  flex: 1;
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.unread-badge {
  flex-shrink: 0;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--el-color-danger);
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.chat-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 16px;
  color: var(--text-primary);
}

.type-tag {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--el-fill-color);
  font-size: 11px;
  font-weight: 400;
  line-height: 18px;
  color: var(--text-secondary);
}

.chat-sub {
  font-size: 12px;
  color: var(--text-secondary);
}

.member-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-fill-color-lighter);
}

.member-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px 2px 2px;
  border-radius: 999px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
}

.member-avatar {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  object-fit: cover;
}

.member-name {
  font-size: 12px;
  color: var(--text-primary);
}

.owner-tag {
  padding: 0 4px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 10px;
  line-height: 16px;
  color: var(--el-color-primary);
}

.kick-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 10px;
  cursor: pointer;
  transition: all 0.15s ease;
  margin-left: 2px;
  padding: 0;
}

.kick-btn:hover {
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
}

.session-online {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--el-color-success);
}

.member-avatar-wrap {
  position: relative;
  display: inline-flex;
}

.online-dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-placeholder);
  border: 1px solid var(--bg-card);
}

.online-dot.on {
  background: var(--el-color-success);
}

.rooms-search {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.room-list {
  margin: 0;
  padding: 0;
  max-height: 420px;
  overflow-y: auto;
  list-style: none;
}

.room-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.room-item:last-child {
  border-bottom: none;
}

.room-avatar {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  object-fit: cover;
  flex-shrink: 0;
}

.room-main {
  flex: 1;
  min-width: 0;
}

.room-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.room-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.room-board-tag {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 10px;
  line-height: 16px;
  color: var(--el-color-primary);
}

.room-meta {
  display: flex;
  gap: 10px;
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-secondary);
}

.room-online {
  color: var(--el-color-success);
}

.room-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.message-area {
  flex: 1;
  padding: 12px 16px;
  overflow-y: auto;
}

.load-older {
  text-align: center;
  padding-bottom: 8px;
}

.no-more {
  font-size: 12px;
  color: var(--text-placeholder);
}

.system-line {
  margin: 8px auto;
  max-width: 70%;
  text-align: center;
  font-size: 12px;
  color: var(--text-secondary);
}

.message-row {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}

.message-row.mine {
  flex-direction: row-reverse;
}

.msg-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.bubble-wrap {
  max-width: 72%;
  min-width: 0;
}

.sender-name {
  margin-bottom: 3px;
  font-size: 12px;
  color: var(--text-secondary);
}

.quote-box {
  padding: 4px 8px;
  margin-bottom: 3px;
  border-left: 2px solid var(--el-color-primary-light-5);
  background: var(--el-fill-color-lighter);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.bubble {
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.mine .bubble {
  background: var(--el-color-primary);
  color: #fff;
}

.msg-image {
  display: block;
  max-width: 240px;
  max-height: 240px;
  border-radius: 6px;
}

.msg-file {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  text-decoration: underline;
}

.msg-time {
  margin-top: 3px;
  font-size: 11px;
  color: var(--text-placeholder);
}

.mine .msg-time {
  text-align: right;
}

.composer {
  padding: 10px 16px 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.composer-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
}

.composer-media {
  display: flex;
  gap: 6px;
}

.session-item.is-top {
  background: var(--el-fill-color-light);
}

.pin-tag {
  font-size: 11px;
  color: var(--el-color-primary);
  font-weight: 700;
  margin-right: 2px;
}

.pinned-tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0, 174, 236, 0.1);
  color: #00aeec;
  font-weight: 400;
}

.message-row {
  position: relative;
}

.msg-actions {
  display: none;
  align-items: center;
  gap: 2px;
  align-self: center;
  padding: 2px 6px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.message-row:hover .msg-actions {
  display: inline-flex;
}

.replying-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 12px;
  background: var(--el-fill-color-light);
  border-radius: 6px;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.replying-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-drawer-content {
  display: flex;
  flex-direction: column;
}

.drawer-header-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.drawer-avatar {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  object-fit: cover;
  flex-shrink: 0;
}

.drawer-title-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.drawer-session-name {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.drawer-session-sub {
  font-size: 12px;
  color: var(--text-secondary);
}

.settings-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  font-size: 14px;
  color: var(--text-primary);
}

.settings-field-group {
  margin-bottom: 14px;
}

.field-label {
  display: block;
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.field-row {
  display: flex;
  gap: 8px;
}

.settings-danger-zone {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.full-btn {
  width: 100%;
}
</style>
