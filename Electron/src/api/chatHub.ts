import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';

import { hubUrl } from '@/config/runtime';
import { useAuthStore } from '@/stores/auth';
import type { ChatMessageDto } from '@/types/chat';

/** /hubs/chat 单例连接；Token 轮换后重连时由 accessTokenFactory 动态取当前值 */
let connection: HubConnection | null = null;
const messageHandlers = new Set<(message: ChatMessageDto) => void>();
const recalledHandlers = new Set<(message: ChatMessageDto) => void>();
const sessionChangedHandlers = new Set<(sessionId: string) => void>();
const reconnectedHandlers = new Set<() => void>();

function buildConnection(): HubConnection {
  const hub = new HubConnectionBuilder()
    .withUrl(hubUrl(), { accessTokenFactory: () => useAuthStore().token })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Warning)
    .build();

  hub.on('MessageCreated', (message: ChatMessageDto) => {
    for (const handler of messageHandlers) {
      handler(message);
    }
  });
  hub.on('MessageRecalled', (message: ChatMessageDto) => {
    for (const handler of recalledHandlers) {
      handler(message);
    }
  });
  hub.on('SessionChanged', (sessionId: string) => {
    for (const handler of sessionChangedHandlers) {
      handler(sessionId);
    }
  });
  hub.onreconnected(() => {
    // 重连后服务端会话组丢失，页面需要重新 JoinSession
    for (const handler of reconnectedHandlers) {
      handler();
    }
  });
  return hub;
}

export async function ensureStarted(): Promise<void> {
  if (!connection) {
    connection = buildConnection();
  }
  if (connection.state === HubConnectionState.Disconnected) {
    await connection.start();
  }
}

export function onMessageCreated(handler: (message: ChatMessageDto) => void): () => void {
  messageHandlers.add(handler);
  return () => messageHandlers.delete(handler);
}

export function onMessageRecalled(handler: (message: ChatMessageDto) => void): () => void {
  recalledHandlers.add(handler);
  return () => recalledHandlers.delete(handler);
}

/** 会话成员变动（建群、邀请、退群）时服务端按 userId 推送，需刷新会话列表 */
export function onSessionChanged(handler: (sessionId: string) => void): () => void {
  sessionChangedHandlers.add(handler);
  return () => sessionChangedHandlers.delete(handler);
}

export function onReconnected(handler: () => void): () => void {
  reconnectedHandlers.add(handler);
  return () => reconnectedHandlers.delete(handler);
}

export async function joinSession(sessionId: string): Promise<void> {
  await connection?.invoke('JoinSession', sessionId);
}

export async function leaveSession(sessionId: string): Promise<void> {
  try {
    await connection?.invoke('LeaveSession', sessionId);
  } catch {
    // 连接已断开时无需清理
  }
}

export async function stop(): Promise<void> {
  if (connection && connection.state !== HubConnectionState.Disconnected) {
    await connection.stop();
  }
  connection = null;
}
