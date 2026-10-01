import { reportEvents } from '@/api/recommend';
import { currentUserId } from '@/utils/auth-guard';
import {
  createRecommendEventQueue,
  enqueueRecommendEvent,
  oldestPendingAt,
  shouldFlushRecommendEvents,
  takeRecommendEventBatch,
  type RecommendEventPayload,
} from '@/utils/recommend-events';

/**
 * 推荐行为埋点薄封装：全应用一个队列，页面只管 track / 离开时 flush。
 * 攒批与去重的纯逻辑在 utils/recommend-events.ts，这里只做定时器与网络。
 */

const queue = createRecommendEventQueue();
let timer: number | null = null;

export function trackRecommendEvent(event: RecommendEventPayload): void {
  // 端点 [Authorize]，游客上报必然 401，不入队也不提示。
  if (!currentUserId()) {
    return;
  }

  const now = Date.now();
  if (!enqueueRecommendEvent(queue, event, now)) {
    return;
  }

  if (shouldFlushRecommendEvents(queue, now)) {
    void flushRecommendEvents();
    return;
  }

  scheduleFlush();
}

/** 页面 onHide / onUnload 时调一次，把没到阈值的零散事件带走。 */
export async function flushRecommendEvents(): Promise<void> {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }

  const batch = takeRecommendEventBatch(queue);
  if (!batch) {
    return;
  }

  try {
    // 控制器是裸 Task，成功 200 空体，不解析响应。
    await reportEvents(batch);
  } catch {
    // 埋点失败静默丢弃这一批：不重试、不回灌、绝不 toast 打断用户。
  }

  if (queue.pending.length > 0) {
    scheduleFlush();
  }
}

function scheduleFlush(): void {
  const oldest = oldestPendingAt(queue);
  if (oldest === null) {
    return;
  }

  // 已有定时器就不重排：最坏情况下旧定时器只会更早带走新事件。
  if (timer !== null) {
    return;
  }

  const delay = Math.max(0, oldest + queue.maxWaitMs - Date.now());
  timer = setTimeout(() => {
    timer = null;
    void flushRecommendEvents();
  }, delay) as unknown as number;
}
