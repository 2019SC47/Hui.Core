/** 推荐埋点纯逻辑：攒批、去重、拆包与停留时长折算，全部可脱离浏览器单测 */

/** 与 Core RecommendContentTypes 对齐；game H5 没有内容页，不接入 */
export const RECOMMEND_CONTENT_TYPE = {
  blog: 'blog',
  forum: 'forum',
  space: 'space',
  video: 'video',
} as const;

export type RecommendContentType = (typeof RECOMMEND_CONTENT_TYPE)[keyof typeof RECOMMEND_CONTENT_TYPE];

/** 与 Core RecommendEventTypes 对齐，取值必须落在服务端白名单内 */
export type RecommendEventType =
  | 'exposure'
  | 'click'
  | 'view'
  | 'dwell'
  | 'like'
  | 'favorite'
  | 'comment'
  | 'share'
  | 'follow'
  | 'hide'
  | 'report';

export interface RecommendEvent {
  contentType: RecommendContentType;
  contentId: string;
  eventType: RecommendEventType;
  /** 只在有真实语义时携带（dwell 为观看秒数）；无值直接省略字段，不传 null / 空串 */
  value?: number;
}

/** Core 单次请求上限（RecommendService.AddEventsAsync 超过 200 直接抛错） */
export const MAX_BATCH = 200;

/** 攒够这个条数立即 flush，避免高频小请求 */
export const FLUSH_THRESHOLD = 20;

/** 兜底定时：没有达到阈值也要在这个间隔内送出去 */
export const FLUSH_INTERVAL_MS = 10_000;

/** dwell 至少要累积这么多秒才值得上报，划过去的瞬间不算 */
export const MIN_DWELL_SECONDS = 10;

export function eventKey(event: RecommendEvent): string {
  return `${event.contentType}|${event.contentId}|${event.eventType}`;
}

/**
 * 会话内去重只覆盖"信号型"事件：同一条内容反复曝光 / 浏览上报的是同一件事。
 * like / favorite / comment 等动作事件每次都是真实交互，不能压掉。
 */
const DEDUP_EVENT_TYPES: ReadonlySet<RecommendEventType> = new Set(['exposure', 'view']);

/** 通过去重检查就登记进 seen 并返回事件，重复的返回 null；seen 为整个会话共享的 Set */
export function acceptEvent(seen: Set<string>, event: RecommendEvent): RecommendEvent | null {
  if (!event.contentId) {
    return null;
  }
  if (DEDUP_EVENT_TYPES.has(event.eventType)) {
    const key = eventKey(event);
    if (seen.has(key)) {
      return null;
    }
    seen.add(key);
  }
  return event;
}

/** 按服务端单请求上限拆包，保持入参顺序 */
export function splitBatches(events: RecommendEvent[], maxBatch = MAX_BATCH): RecommendEvent[][] {
  const batches: RecommendEvent[][] = [];
  for (let index = 0; index < events.length; index += maxBatch) {
    batches.push(events.slice(index, index + maxBatch));
  }
  return batches;
}

/** 累积的可见毫秒数折算成秒；不足门槛返回 null，不产生半截 dwell */
export function toDwellSeconds(accumulatedMs: number, minSeconds = MIN_DWELL_SECONDS): number | null {
  const seconds = Math.floor(accumulatedMs / 1000);
  return seconds >= minSeconds ? seconds : null;
}
