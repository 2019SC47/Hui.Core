/**
 * 推荐行为埋点的攒批 / 去重纯逻辑（POST /api/v1/recommend/events/batch）。
 * 这里只维护可序列化的队列状态，不碰定时器与网络，页面通过
 * composables/use-recommend-events.ts 的薄封装使用，保证可直测。
 * 服务端单次上限 200 条（RecommendService.AddEventsAsync），超量分批取走。
 */

export interface RecommendEventPayload {
  contentType: string;
  contentId: string;
  eventType: string;
  /** 仅在事件本身有数值语义时携带（如 dwell 的秒数）；省略时不下发该字段。 */
  value?: number;
}

interface QueuedEvent {
  event: RecommendEventPayload;
  enqueuedAt: number;
}

export interface RecommendEventQueue {
  pending: QueuedEvent[];
  /** 本次会话内已受理过的事件指纹，重复交互不再累计。 */
  seen: Set<string>;
  flushThreshold: number;
  maxWaitMs: number;
  maxBatchSize: number;
}

export function createRecommendEventQueue(options?: {
  flushThreshold?: number;
  maxWaitMs?: number;
  maxBatchSize?: number;
}): RecommendEventQueue {
  return {
    pending: [],
    seen: new Set<string>(),
    flushThreshold: options?.flushThreshold ?? 10,
    maxWaitMs: options?.maxWaitMs ?? 5000,
    // 与服务端 200 条上限对齐，留 50 条余量避免与其他来源叠加越界。
    maxBatchSize: options?.maxBatchSize ?? 150,
  };
}

export function eventKeyOf(event: RecommendEventPayload): string {
  return `${event.contentType}|${event.contentId}|${event.eventType}`;
}

/**
 * 入队；非法事件与同会话重复事件直接忽略并返回 false。
 * value 只接受有限非负数：dwell 之外的语义没有数值来源，宁可不带。
 */
export function enqueueRecommendEvent(
  queue: RecommendEventQueue,
  event: RecommendEventPayload,
  now: number
): boolean {
  if (!event.contentType || !event.contentId || !event.eventType) {
    return false;
  }

  if (event.value !== undefined && (!Number.isFinite(event.value) || event.value < 0)) {
    return false;
  }

  const key = eventKeyOf(event);
  if (queue.seen.has(key)) {
    return false;
  }

  queue.seen.add(key);
  queue.pending.push({ event, enqueuedAt: now });
  return true;
}

/** 达到条数阈值或最早一条等待超时即该 flush；队列空时永远 false。 */
export function shouldFlushRecommendEvents(queue: RecommendEventQueue, now: number): boolean {
  if (queue.pending.length === 0) {
    return false;
  }

  return queue.pending.length >= queue.flushThreshold || now - queue.pending[0].enqueuedAt >= queue.maxWaitMs;
}

/**
 * 取走一批待发事件（服务端单请求上限内），剩余留在队列等下一次 flush。
 * 取走即视为已交付：失败由封装侧静默丢弃，不从这里回灌。
 */
export function takeRecommendEventBatch(queue: RecommendEventQueue): RecommendEventPayload[] | null {
  if (queue.pending.length === 0) {
    return null;
  }

  return queue.pending.splice(0, queue.maxBatchSize).map((row) => row.event);
}

/** 最早一条的入队时间，供封装侧算下一次定时 flush 的延后量；空队列返回 null。 */
export function oldestPendingAt(queue: RecommendEventQueue): number | null {
  return queue.pending.length ? queue.pending[0].enqueuedAt : null;
}

/**
 * 页面停留秒数计时器：只累计「可见」区间，onHide 暂停、onShow 恢复，
 * 与 dwell 事件「真实停留」的语义一致；纯状态不碰生命周期。
 */
export interface DwellTracker {
  startedAt: number | null;
  seconds: number;
}

export function createDwellTracker(): DwellTracker {
  return { startedAt: null, seconds: 0 };
}

export function startDwell(tracker: DwellTracker, now: number): void {
  if (tracker.startedAt === null) {
    tracker.startedAt = now;
  }
}

export function pauseDwell(tracker: DwellTracker, now: number): void {
  if (tracker.startedAt === null) {
    return;
  }

  tracker.seconds += Math.max(0, now - tracker.startedAt) / 1000;
  tracker.startedAt = null;
}

/** 结算并清零（含进行中的一段），返回整秒；离开页面时取一次即可。 */
export function takeDwellSeconds(tracker: DwellTracker, now: number): number {
  pauseDwell(tracker, now);
  const seconds = Math.floor(tracker.seconds);
  tracker.seconds = 0;
  return seconds;
}
