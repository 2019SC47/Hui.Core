import { defineStore } from 'pinia';

import * as chatApi from '@/api/modules/chat';
import * as hub from '@/api/chatHub';
import * as storageApi from '@/api/modules/storage';
import { onNotificationClicked, setTrayBadge, showNotification } from '@/platform/desktop';
import { useAppStore } from '@/stores/app';
import { useAuthStore } from '@/stores/auth';
import type { ChatMessageDto, ChatSessionDto } from '@/types/chat';

const MESSAGE_PAGE_SIZE = 30;

/** SignalR 订阅只能在主界面存续期间注册一次，用模块级句柄管理 */
let disposeMessage: (() => void) | null = null;
let disposeReconnect: (() => void) | null = null;
let disposeNotificationClick: (() => void) | null = null;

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
      disposeReconnect = hub.onReconnected(() => {
        void this.rejoinActive();
      });
      disposeNotificationClick = onNotificationClicked(() => {
        void this.focusMessages();
      });
      await this.connect();
      await this.loadSessions();
    },
    disposeHub() {
      disposeMessage?.();
      disposeReconnect?.();
      disposeNotificationClick?.();
      disposeMessage = null;
      disposeReconnect = null;
      disposeNotificationClick = null;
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
        this.sessions = await chatApi.getSessions();
        this.syncBadge();
      } catch {
        this.sessionsError = '会话列表加载失败，请检查网络或稍后重试';
      } finally {
        this.sessionsLoading = false;
      }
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
      this.appendMessage(message);

      if (this.activeSessionId === message.sessionId) {
        if (!isSelf) {
          await this.markRead(message.sessionId, message.id);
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
  },
});

function previewMessage(message: ChatMessageDto): string {
  if (message.messageType === 'image') {
    return '[图片]';
  }
  if (message.messageType === 'file') {
    return '[文件]';
  }
  return message.content?.trim() || '[新消息]';
}
