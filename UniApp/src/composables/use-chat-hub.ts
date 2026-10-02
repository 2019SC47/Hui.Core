// #ifdef H5
import * as signalR from '@microsoft/signalr';
// #endif
import { CHAT_HUB_URL } from '@/config';
import { useAuthStore } from '@/stores/auth';
import type { ChatMessage } from '@/api/chat';

export interface ChatHubHandlers {
  /** 已 JoinSession 的会话有新消息时推送完整消息 */
  onMessage?: (message: ChatMessage) => void;
  /** 会话内消息被撤回时向会话分组推送撤回后的完整消息（messageType=recalled） */
  onMessageRecalled?: (message: ChatMessage) => void;
  /** 任意成员会话来消息即推送 sessionId（不要求在页内），会话列表用于刷新未读与排序 */
  onSessionChanged?: (sessionId: string) => void;
  /** 自动重连成功：断开期间的推送不会补发，页面据此按游标补拉一次 */
  onReconnected?: () => void;
}

export interface ChatHub {
  join: (sessionId: string) => Promise<void>;
  listen: () => Promise<void>;
  stop: () => Promise<void>;
}

/**
 * 聊天实时推送：Core 的 ChatHub 在消息落库后向会话分组发 MessageCreated、向成员发 SessionChanged。
 * 只负责连接与分组，页面继续用 HTTP 拉历史，推送断开时退化为「刷新可见」而不是报错。
 *
 * 实时通道只在 H5 生效：@microsoft/signalr 依赖浏览器 WebSocket，小程序端不可用，
 * 因此整段连接逻辑用 #ifdef H5 包住，小程序保持现有的 onShow / onPullDown HTTP 刷新。
 */
export function useChatHub(handlers: ChatHubHandlers): ChatHub {
  const auth = useAuthStore();

  // 非 H5 保持空实现，页面继续走 HTTP 通道；H5 分支在下方覆盖这三个函数。
  let join = async (_sessionId: string): Promise<void> => undefined;
  let listen = async (): Promise<void> => undefined;
  let stop = async (): Promise<void> => undefined;

  // #ifdef H5
  let connection: signalR.HubConnection | null = null;
  let currentSessionId = '';

  function build(): signalR.HubConnection {
    const conn = new signalR.HubConnectionBuilder()
      .withUrl(CHAT_HUB_URL, { accessTokenFactory: () => auth.accessToken })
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

    // 重连后是一条全新的连接，不重新入组就再也收不到推送
    conn.onreconnected(() => {
      if (currentSessionId) {
        void conn.invoke('JoinSession', currentSessionId).catch(() => undefined);
      }
      handlers.onReconnected?.();
    });

    return conn;
  }

  async function ensureConnected(): Promise<signalR.HubConnection> {
    if (!connection) {
      connection = build();
    }
    if (connection.state === signalR.HubConnectionState.Disconnected) {
      await connection.start();
    }
    return connection;
  }

  async function stopConnection(): Promise<void> {
    const conn = connection;
    connection = null;
    currentSessionId = '';
    if (conn) {
      await conn.stop().catch(() => undefined);
    }
  }

  /** 会话列表页：只保持在线收 SessionChanged，不进具体会话组 */
  listen = async (): Promise<void> => {
    if (!auth.isLogin) {
      return;
    }
    try {
      await ensureConnected();
    } catch {
      // 连不上就保留 HTTP 通道，不打断页面
      await stopConnection();
    }
  };

  join = async (sessionId: string): Promise<void> => {
    if (!auth.isLogin) {
      return;
    }
    currentSessionId = sessionId;
    try {
      const conn = await ensureConnected();
      await conn.invoke('JoinSession', sessionId);
    } catch {
      await stopConnection();
    }
  };

  stop = stopConnection;
  // #endif

  return { join, listen, stop };
}
