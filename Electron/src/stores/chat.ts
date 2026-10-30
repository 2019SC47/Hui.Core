import { defineStore } from 'pinia';

import * as chatApi from '@/api/modules/chat';
import * as hub from '@/api/chatHub';
import * as storageApi from '@/api/modules/storage';
import { onNotificationClicked, onSystemResume, setTrayBadge, showNotification } from '@/platform/desktop';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import {
  advanceCursor,
  hasSequenceGap,
  maxChangeSequence,
  mergeMessages,
  shouldContinueSync,
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
} from '@/utils/chatSync';
import type { ChatAiStateDto, ChatMessageDto, ChatSessionDto } from '@/types/chat';

const MESSAGE_PAGE_SIZE = 30;

/** SignalR 订阅只能在主界面存续期间注册一次，用模块级句柄管理 */
let disposeMessage: (() => void) | null = null;
let disposeRecalled: (() => void) | null = null;
let disposeSessionChanged: (() => void) | null = null;
let disposeReconnect: (() => void) | null = null;
let disposeNotificationClick: (() => void) | null = null;
let disposeSystemResume: (() => void) | null = null;

/** Core 限消息发送后 2 分钟内可撤回 */
const RECALL_WINDOW_MS = 2 * 60 * 1000;

interface ChatState {
  sessions: ChatSessionDto[];
  activeSessionId: string;
  messages: Record<string, ChatMessageDto[]>;
  sessionsLoading: boolean;
  sessionsError: string;
  messagesLoading: boolean;
  messagesError: string;
  connected: boolean;
  sending: boolean;
  /** 当前引用回复的原消息，发送成功后清空 */
  replyTo: ChatMessageDto | null;
  /** 图片 / 文件上传发送中 */
  uploading: boolean;
  /** 系统通知点击后要定位的会话 */
  pendingFocusSessionId: string;
  /** AI 自动回复状态与模型 */
  aiState: ChatAiStateDto | null;
  aiRetrying: boolean;
  /** 每个会话的断线补拉游标（changeSequence） */
  syncCursor: Record<string, number>;
}

export const useChatStore = defineStore('chat', {
  state: (): ChatState => ({
    sessions: [],
    activeSessionId: '',
    messages: {},
    sessionsLoading: false,
    sessionsError: '',
    messagesLoading: false,
    messagesError: '',
    connected: false,
    sending: false,
    replyTo: null,
    uploading: false,
    pendingFocusSessionId: '',
    aiState: null,
    aiRetrying: false,
    syncCursor: {},
  }),
  getters: {
    unreadTotal: (state) => state.sessions.reduce((total, session) => total + session.unreadCount, 0),
    activeSession(state): ChatSessionDto | null {
      return state.sessions.find((session) => session.id === state.activeSessionId) ?? null;
    },
    activeMessages(state): ChatMessageDto[] {
      return state.messages[state.activeSessionId] ?? [];
    },
  },
  actions: {
    /** 主界面挂载时调用：订阅实时消息并加载会话列表 */
    async initialise() {
      this.disposeHub();
      disposeMessage = hub.onMessageCreated((message) => {
        void this.handleIncoming(message);
      });
      disposeRecalled = hub.onMessageRecalled((message) => {
        this.applyRecalled(message);
      });
      disposeSessionChanged = hub.onSessionChanged(() => {
        void this.loadSessions();
      });
      disposeReconnect = hub.onReconnected(() => {
        void this.rejoinActive();
      });
      disposeNotificationClick = onNotificationClicked(() => {
        void this.focusMessages();
      });
      disposeSystemResume = onSystemResume(() => {
        void this.resumeAfterSleep();
      });
      await this.connect();
      await this.loadSessions();
    },
    disposeHub() {
      disposeMessage?.();
      disposeRecalled?.();
      disposeSessionChanged?.();
      disposeReconnect?.();
      disposeNotificationClick?.();
      disposeSystemResume?.();
      disposeMessage = null;
      disposeRecalled = null;
      disposeSessionChanged = null;
      disposeReconnect = null;
      disposeNotificationClick = null;
      disposeSystemResume = null;
    },
    async connect() {
      try {
        await hub.ensureStarted();
        this.connected = true;
      } catch {
        // 实时通道不可用不影响历史消息与发送（发送仍走 HTTP）
        this.connected = false;
      }
    },
    async loadSessions() {
      this.sessionsLoading = true;
      this.sessionsError = '';
      try {
        const sessions = await chatApi.getSessions();
        // 置顶会话始终在前，其余保持服务端返回顺序
        this.sessions = [...sessions.filter((item) => item.isTop), ...sessions.filter((item) => !item.isTop)];
        this.syncBadge();
      } catch {
        this.sessionsError = '会话列表加载失败，请检查网络或稍后重试';
      } finally {
        this.sessionsLoading = false;
      }
    },
    /** 休眠恢复后 Access Token 通常已过期、SignalR 组已丢失，先续期再重建连接并重新入组 */
    async resumeAfterSleep() {
      const auth = useAuthStore();
      if (auth.refreshToken) {
        await auth.refreshTokens();
      }
      await hub.stop();
      await this.connect();
      // rejoinActive 会把 connected 置回 true，重建失败时不能调用它
      if (this.connected) {
        await this.rejoinActive();
      }
      void this.loadSessions();
    },
    async teardown() {
      this.disposeHub();
      await hub.stop();
      this.connected = false;
      this.sessions = [];
      this.messages = {};
      this.activeSessionId = '';
      this.sessionsError = '';
      this.messagesError = '';
      this.replyTo = null;
      this.uploading = false;
      this.pendingFocusSessionId = '';
      this.aiState = null;
      this.aiRetrying = false;
      this.syncCursor = {};
      await setTrayBadge(0);
    },
    /** 打开会话：清未读 → 加入 SignalR 组 → 拉历史消息 → 上报已读 */
    async openSession(sessionId: string) {
      const session = this.sessions.find((item) => item.id === sessionId);
      if (!session) {
        return;
      }
      this.activeSessionId = sessionId;
      this.replyTo = null;
      session.unreadCount = 0;
      this.syncBadge();
      await this.connect();
      try {
        await hub.joinSession(sessionId);
      } catch {
        // 实时通道不可用时仍可查看历史消息
      }
      await this.loadMessages(sessionId);
      await this.loadAiState(sessionId);
      this.syncCursor[sessionId] = maxChangeSequence(this.messages[sessionId] ?? []);
      const latest = this.messages[sessionId]?.[this.messages[sessionId].length - 1];
      if (latest) {
        await this.markRead(sessionId, latest.id);
      }
    },
    /** 断线重连后服务端组信息丢失，需要重新加入当前会话 */
    async rejoinActive() {
      this.connected = true;
      if (this.activeSessionId) {
        try {
          await hub.joinSession(this.activeSessionId);
        } catch {
          this.connected = false;
        }
        void this.loadAiState(this.activeSessionId);
        // 断线期间错过的消息与撤回必须补拉回来，仅重新入组不会补历史
        void this.syncActiveMessages();
      }
    },
    /**
     * 断线补拉：从 changeSequence 游标起按页拉齐，同 id 就地覆盖（撤回后的那条换成新状态）、
     * 新 id 入列，游标只前进；翻页有上限，避免服务端持续高产时一直拉历史。
     */
    async syncActiveMessages() {
      const sessionId = this.activeSessionId;
      if (!sessionId) {
        return;
      }
      let cursor = this.syncCursor[sessionId] ?? maxChangeSequence(this.messages[sessionId] ?? []);
      let rounds = 0;
      try {
        while (rounds < SYNC_MAX_ROUNDS) {
          const result = await chatApi.syncMessages(sessionId, cursor, SYNC_LIMIT);
          const merged = mergeMessages(this.messages[sessionId] ?? [], result.items);
          this.messages = { ...this.messages, [sessionId]: merged };
          const next = advanceCursor(cursor, result);
          const again = shouldContinueSync(cursor, next, result);
          cursor = next;
          rounds += 1;
          if (!again) {
            break;
          }
        }
        this.syncCursor[sessionId] = cursor;
      } catch {
        // 补拉失败不打断正常交互，游标保持不动等下次重连再补
      }
    },
    async loadMessages(sessionId: string) {
      this.messagesLoading = true;
      this.messagesError = '';
      try {
        const page = await chatApi.getMessages(sessionId, 1, MESSAGE_PAGE_SIZE);
        // 服务端按时间倒序分页，界面按时间正序展示
        this.messages = { ...this.messages, [sessionId]: [...page.items].reverse() };
      } catch {
        this.messagesError = '消息加载失败，请稍后重试';
      } finally {
        this.messagesLoading = false;
      }
    },
    async sendText(content: string) {
      const sessionId = this.activeSessionId;
      const text = content.trim();
      if (!sessionId || !text) {
        return;
      }
      this.sending = true;
      try {
        const message = await chatApi.sendMessage(sessionId, {
          messageType: 'text',
          content: text,
          replyMessageId: this.replyTo?.id ?? null,
        });
        this.appendMessage(message);
        this.replyTo = null;
      } finally {
        this.sending = false;
      }
    },
    setReplyTo(message: ChatMessageDto) {
      this.replyTo = message;
    },
    clearReplyTo() {
      this.replyTo = null;
    },
    /** 图片 / 文件消息：先传 Storage 拿 contentUrl，再按 Chat 契约发送 */
    async sendAttachment(file: File, messageType: 'image' | 'file') {
      const sessionId = this.activeSessionId;
      if (!sessionId || !file) {
        return;
      }
      this.uploading = true;
      try {
        const stored = await storageApi.uploadFile(file, true);
        const message = await chatApi.sendMessage(sessionId, {
          messageType,
          content: messageType === 'file' ? file.name : null,
          fileUrl: stored.contentUrl,
          replyMessageId: this.replyTo?.id ?? null,
        });
        this.appendMessage(message);
        this.replyTo = null;
      } finally {
        this.uploading = false;
      }
    },
    /** HTTP 返回与 SignalR 推送会各来一次，按 Id 去重 */
    appendMessage(message: ChatMessageDto) {
      const list = this.messages[message.sessionId] ?? [];
      if (!list.some((item) => item.id === message.id)) {
        this.messages = { ...this.messages, [message.sessionId]: [...list, message] };
      }
      this.touchSession(message);
    },
    touchSession(message: ChatMessageDto) {
      const index = this.sessions.findIndex((session) => session.id === message.sessionId);
      if (index < 0) {
        return;
      }
      const session = { ...this.sessions[index], lastMessage: message };
      this.sessions = [session, ...this.sessions.filter((_, position) => position !== index)];
    },
    syncBadge() {
      void setTrayBadge(this.unreadTotal);
    },
    /** 实时消息入口：当前会话直接入列，其他会话累加未读并弹系统通知 */
    async handleIncoming(message: ChatMessageDto) {
      const auth = useAuthStore();
      if (!this.sessions.some((session) => session.id === message.sessionId)) {
        // 对方首次发起私聊时列表里还没有该会话
        await this.loadSessions();
      }
      const isSelf = message.senderId === auth.userId;
      const session = this.sessions.find((item) => item.id === message.sessionId);
      if (session && !isSelf && this.activeSessionId !== message.sessionId) {
        session.unreadCount += 1;
      }
      // 实时推送跳号说明中间有没见过的变更（消息或撤回），就地补拉补齐而不是等重连
      if (this.activeSessionId === message.sessionId && hasSequenceGap(this.syncCursor[message.sessionId] ?? 0, message)) {
        void this.syncActiveMessages();
      }
      this.appendMessage(message);

      if (this.activeSessionId === message.sessionId) {
        if (!isSelf) {
          await this.markRead(message.sessionId, message.id);
        }
        if (message.isAiGenerated || this.aiState?.isAi) {
          void this.loadAiState(message.sessionId);
        }
        return;
      }
      this.syncBadge();
      await this.notify(message, session);
    },
    async markRead(sessionId: string, messageId: string) {
      try {
        await chatApi.markRead(sessionId, messageId);
      } catch {
        // 已读上报失败不影响本地展示
      }
    },
    /** 撤回自己的消息：服务端限 2 分钟内，成功后按 Id 原位替换为 recalled 版本 */
    async recallMessage(message: ChatMessageDto) {
      const recalled = await chatApi.recallMessage(message.sessionId, message.id);
      this.applyRecalled(recalled);
    },
    /** 本地与 Hub MessageRecalled 共用：按 Id 原位替换，不在列表时忽略 */
    applyRecalled(recalled: ChatMessageDto) {
      const list = this.messages[recalled.sessionId];
      if (list) {
        const index = list.findIndex((item) => item.id === recalled.id);
        if (index >= 0) {
          const next = [...list];
          next[index] = recalled;
          this.messages = { ...this.messages, [recalled.sessionId]: next };
        }
      }
      const session = this.sessions.find((item) => item.id === recalled.sessionId);
      if (session?.lastMessage?.id === recalled.id) {
        session.lastMessage = recalled;
      }
    },
    canRecall(message: ChatMessageDto): boolean {
      return (
        message.senderId === useAuthStore().userId &&
        message.messageType !== 'recalled' &&
        Date.now() - new Date(message.createdAt).getTime() <= RECALL_WINDOW_MS
      );
    },
    /** 删除会话：私聊移除记录，群聊 / 聊天室等同退出后不再接收推送 */
    async removeSession(sessionId: string) {
      await chatApi.deleteSession(sessionId);
      this.afterSessionGone(sessionId);
    },
    /** 退出群聊 / 聊天室，保留服务端成员记录之外的会话 */
    async quitSession(sessionId: string) {
      await chatApi.leaveSession(sessionId);
      this.afterSessionGone(sessionId);
    },
    afterSessionGone(sessionId: string) {
      this.sessions = this.sessions.filter((item) => item.id !== sessionId);
      if (this.activeSessionId === sessionId) {
        this.activeSessionId = '';
      }
      this.syncBadge();
      void hub.leaveSession(sessionId);
    },
    async updateSessionSettings(sessionId: string, isTop: boolean, isMuted: boolean) {
      await chatApi.updateSessionSettings(sessionId, { isTop, isMuted });
      const session = this.sessions.find((item) => item.id === sessionId);
      if (session) {
        session.isTop = isTop;
        session.isMuted = isMuted;
      }
    },
    /** 加入公开聊天室后刷新列表并直接打开 */
    async joinRoom(sessionId: string) {
      await chatApi.joinRoom(sessionId);
      await this.loadSessions();
      await this.openSession(sessionId);
    },
    async createRoom(name: string, description: string) {
      const sessionId = await chatApi.createRoom({ name: name.trim(), description: description.trim() || null });
      await this.loadSessions();
      await this.openSession(sessionId);
      return sessionId;
    },
    async createGroup(name: string, memberIds: string[]) {
      const sessionId = await chatApi.createGroup({ name: name.trim(), memberIds });
      await this.loadSessions();
      await this.openSession(sessionId);
      return sessionId;
    },
    async inviteMembers(sessionId: string, memberIds: string[]) {
      await chatApi.addMembers(sessionId, memberIds);
      await this.loadSessions();
    },
    async notify(message: ChatMessageDto, session: ChatSessionDto | undefined) {
      const app = useAppStore();
      if (!app.notifications || document.hasFocus()) {
        return;
      }
      // 记住来源会话，用户点击系统通知时直接定位到该会话
      this.pendingFocusSessionId = message.sessionId;
      await showNotification({
        title: session?.name ?? '新消息',
        body: `${message.senderName ?? ''}：${previewMessage(message)}`.replace(/^：/, ''),
      });
    },
    /** 点击系统通知后主进程已唤起窗口，这里切到消息页并打开来源会话 */
    async focusMessages() {
      const { default: router } = await import('@/router');
      const sessionId = this.pendingFocusSessionId;
      this.pendingFocusSessionId = '';
      if (router.currentRoute.value.name !== 'messages') {
        await router.push({ name: 'messages' });
      }
      if (sessionId) {
        await this.openSession(sessionId);
      }
    },
    async loadAiState(sessionId?: string) {
      const id = sessionId ?? this.activeSessionId;
      if (!id) {
        this.aiState = null;
        return;
      }
      try {
        this.aiState = await chatApi.getAiState(id);
      } catch {
        this.aiState = null;
      }
    },
    async setAiModel(modelCode: string) {
      if (!this.activeSessionId) return;
      await chatApi.setAiModel(this.activeSessionId, modelCode);
      await this.loadAiState(this.activeSessionId);
    },
    async retryAiReply(sourceId: string) {
      if (!this.activeSessionId) return;
      this.aiRetrying = true;
      try {
        await chatApi.retryAiReply(this.activeSessionId, sourceId);
        await this.loadAiState(this.activeSessionId);
      } finally {
        this.aiRetrying = false;
      }
    },
  },
});

function previewMessage(message: ChatMessageDto): string {
  if (message.messageType === 'recalled') {
    return '[消息已撤回]';
  }
  if (message.messageType === 'image') {
    return '[图片]';
  }
  if (message.messageType === 'file') {
    return '[文件]';
  }
  return message.content?.trim() || '[新消息]';
}
