import * as signalR from '@microsoft/signalr';

import { useAuthStore } from '@/stores/auth';
import type { ChatMessageDto } from '@/types/chat';

/** 相对路径经 Vite 代理或站点同源转发到 Core Host 的 /hubs/chat */
const HUB_URL = import.meta.env.VITE_CHAT_HUB || '/hubs/chat';

/**
 * 聊天实时推送：Core 的 ChatHub 在消息落库后向会话分组发 MessageCreated。
 * 只负责连接与分组，页面继续用 REST 拉历史，推送断开时退化为「刷新可见」而不是报错。
 */
export function useChatHub(onMessage: (message: ChatMessageDto) => void) {
  const auth = useAuthStore();
  let connection: signalR.HubConnection | null = null;
  let sessionId = '';

  function build(): signalR.HubConnection {
    const conn = new signalR.HubConnectionBuilder()
      .withUrl(HUB_URL, { accessTokenFactory: () => auth.token })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.None)
      .build();
    conn.on('MessageCreated', onMessage);
    // 重连后是一条全新的连接，不重新入组就再也收不到推送
    conn.onreconnected(() => {
      if (sessionId) void conn.invoke('JoinSession', sessionId).catch(() => undefined);
    });
    return conn;
  }

  async function join(nextSessionId: string): Promise<void> {
    if (!auth.isLogin) return;
    sessionId = nextSessionId;
    if (!connection) connection = build();
    try {
      if (connection.state === signalR.HubConnectionState.Disconnected) {
        await connection.start();
      }
      await connection.invoke('JoinSession', sessionId);
    } catch {
      // 连不上就保留 REST 通道，不打断页面
      await stop();
    }
  }

  async function stop(): Promise<void> {
    const conn = connection;
    connection = null;
    sessionId = '';
    if (conn) await conn.stop().catch(() => undefined);
  }

  return { join, stop };
}
