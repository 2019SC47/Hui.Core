/**
 * SignalR 边界预留：Core 尚未提供 Hub 契约（见 docs/全平台开发路线.md 第二阶段）。
 * 实时能力落地时在此实现连接、订阅与重连，页面只依赖 RealtimeClient，不直接引入 SDK。
 */
export interface RealtimeClient {
  start(): Promise<void>;
  stop(): void;
  on(event: string, handler: (payload: unknown) => void): void;
  off(event: string, handler: (payload: unknown) => void): void;
}

export function createRealtimeClient(): RealtimeClient {
  throw new Error('实时模块尚未实现：等待 Core SignalR Hub 契约确定');
}
