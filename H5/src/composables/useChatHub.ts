import * as signalR from '@microsoft/signalr';

import { useAuthStore } from '@/stores/auth';
import type { ChatMessageDto } from '@/types/chat';

/** 相对路径经 Vite 代理或站点同源转发到 Core Host 的 /hubs/chat */
const HUB_URL = import.meta.env.VITE_CHAT_HUB || '/hubs/chat';

export interface ChatHubHandlers {
  /** 已 JoinSession 的会话有新消息时推送完整消息 */
  onMessage?: (message: ChatMessageDto) => void;
  /** 消息被撤回时向会话分组推送改写后的完整消息（messageType 已是 recalled） */
  onMessageRecalled?: (message: ChatMessageDto) => void;
  /** 任意成员会话来消息即推送 sessionId（不要求在页内），会话列表用于刷新未读与排序 */
  onSessionChanged?: (sessionId: string) => void;
  /** 断线重连成功后回调：断开期间漏掉的推送用 REST 补历史，推送通道不作持久事实 */
  onResumed?: () => void;
}

/**
 * 聊天实时推送：Core 的 ChatHub 在消息落库后向会话分组发 MessageCreated、向成员发 SessionChanged。
 * 只负责连接与分组，页面继续用 REST 拉历史，推送断开时退化为「刷新可见」而不是报错。
 */
export function useChatHub(handlers: ChatHubHandlers) {
  const auth = useAuthStore();
  let connection: signalR.HubConnection | null = null;
  let sessionId = '';

  function build(): signalR.HubConnection {
    const conn = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, { accessTokenFactory: () => auth.token })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.None)
      .build();
    if (handlers.onMessage) {
      conn.on('MessageCreated', handlers.onMessage);
    }
    if (handlers.onMessageRecalled) {
      conn.on('MessageRecalled', handlers.onMessageRecalled);
    }
    if (handlers.onSessionChanged) {
      conn.on('SessionChanged', handlers.onSessionChanged);
    }
    // 重连后是一条全新的连接，不重新入组就再也收不到推送；漏掉的消息由 onResumed 补拉
    conn.onreconnected(() => {
      if (sessionId) void conn.invoke('JoinSession', sessionId).catch(() => undefined);
      handlers.onResumed?.();
    });
    return conn;
  }

  async function ensureConnected(): Promise<signalR.HubConnection> {
    if (!connection) connection = build();
    if (connection.state === signalR.HubConnectionState.Disconnected) {
      await connection.start();
    }
    return connection;
  }

  /** 会话列表页：只保持在线收 SessionChanged，不进具体会话组 */
  async function listen(): Promise<void> {
    if (!auth.isLogin) return;
    try {
      await ensureConnected();
    } catch {
      // 连不上就保留 REST 通道，不打断页面
      await stop();
    }
  }

  async function join(nextSessionId: string): Promise<void> {
    if (!auth.isLogin) return;
    sessionId = nextSessionId;
    try {
      const conn = await ensureConnected();
      await conn.invoke('JoinSession', sessionId);
    } catch {
      await stop();
    }
  }

  async function stop(): Promise<void> {
    const conn = connection;
    connection = null;
    sessionId = '';
    if (conn) await conn.stop().catch(() => undefined);
  }

  /** 前后台恢复：断开的连接立即重启，重连中的交给自动重连，已连接的重新入组；会话列表页退化为只保连接 */
  async function resume(): Promise<void> {
    if (!auth.isLogin) return;
    const target = sessionId;
    if (!connection || connection.state === signalR.HubConnectionState.Disconnected) {
      if (target) await join(target);
      else await listen();
      return;
    }
    if (connection.state === signalR.HubConnectionState.Connected && target) {
      await connection.invoke('JoinSession', target).catch(() => undefined);
    }
  }

  return { join, listen, resume, stop };
}
