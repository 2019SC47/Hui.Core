import { nextTick, onBeforeUnmount, onMounted, type Ref } from 'vue';

import { addEvents } from '@/api/modules/recommend';
import { useAuthStore } from '@/stores/auth';
import {
  acceptEvent,
  FLUSH_INTERVAL_MS,
  FLUSH_THRESHOLD,
  MIN_DWELL_SECONDS,
  splitBatches,
  toDwellSeconds,
  type RecommendContentType,
  type RecommendEvent,
  type RecommendEventType,
} from '@/utils/recommend-track';

/**
 * 会话级单例：全部页面共用一个缓冲区和去重集合。
 * 埋点是旁路能力——失败静默丢弃、永不 toast；未登录时端点必 401，直接不攒。
 */
const pending: RecommendEvent[] = [];
const seen = new Set<string>();
let flushTimer = 0;
let globalLifecycleBound = false;

function scheduleFlush() {
  if (flushTimer) {
    return;
  }
  flushTimer = window.setTimeout(() => {
    flushTimer = 0;
    void flush();
  }, FLUSH_INTERVAL_MS);
}

async function flush(): Promise<void> {
  if (!pending.length) {
    return;
  }
  const events = pending.splice(0, pending.length);
  for (const batch of splitBatches(events)) {
    try {
      await addEvents(batch);
    } catch {
      // 后台补报失败静默丢弃：埋点缺几条不影响业务，更不能打断用户
    }
  }
}

function bindGlobalLifecycle() {
  if (globalLifecycleBound || typeof document === 'undefined') {
    return;
  }
  globalLifecycleBound = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      void flush();
    }
  });
  // 移动端切后台 / 关页面只保证 pagehide，beforeunload 在 iOS 上经常不触发
  window.addEventListener('pagehide', () => void flush());
}

/** 记录一次真实发生的交互；调用方只在动作真实产生时调用，不伪造类型 */
export function track(contentType: RecommendContentType, contentId: string, eventType: RecommendEventType, value?: number): void {
  bindGlobalLifecycle();
  const auth = useAuthStore();
  if (!auth.isLogin) {
    return;
  }
  const event: RecommendEvent = value === undefined ? { contentType, contentId, eventType } : { contentType, contentId, eventType, value };
  if (!acceptEvent(seen, event)) {
    return;
  }
  pending.push(event);
  if (pending.length >= FLUSH_THRESHOLD) {
    void flush();
    return;
  }
  scheduleFlush();
}

/**
 * 一条内容的类型来源：固定类型，或按元素自取（混合内容流用 data-track-type 区分）。
 * 取不到类型就跳过上报，不猜类型。
 */
type ExposureContentType = RecommendContentType | ((el: HTMLElement) => RecommendContentType | null);

/** 列表条目曝光：给元素加 data-track-id=<contentId>，进视口过半即上报一次 */
export function useExposureTrack(rootEl: Ref<HTMLElement | null>, contentType: ExposureContentType) {
  let observer: IntersectionObserver | null = null;

  function resolve(el: HTMLElement): RecommendContentType | null {
    return typeof contentType === 'function' ? contentType(el) : contentType;
  }

  function scan() {
    if (!observer || !rootEl.value) {
      return;
    }
    for (const el of rootEl.value.querySelectorAll<HTMLElement>('[data-track-id]')) {
      if (!el.hasAttribute('data-track-observed')) {
        el.setAttribute('data-track-observed', '1');
        observer.observe(el);
      }
    }
  }

  function rescan() {
    void nextTick(scan);
  }

  onMounted(() => {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }
          const el = entry.target as HTMLElement;
          observer?.unobserve(el);
          const contentId = el.getAttribute('data-track-id');
          const resolved = resolve(el);
          if (contentId && resolved) {
            track(resolved, contentId, 'exposure');
          }
        }
      },
      { threshold: 0.5 },
    );
    scan();
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return { rescan };
}

/**
 * 详情页停留：只累积页面可见时间，隐藏或卸载时折算 dwell；
 * getId 延迟取，避免详情加载失败时把空 id 记进会话。
 */
export function useDwellTrack(
  contentType: RecommendContentType,
  getId: () => string | null,
  minSeconds = MIN_DWELL_SECONDS,
) {
  let accumulatedMs = 0;
  let visibleFrom = 0;

  function flushDwell() {
    if (!visibleFrom) {
      return;
    }
    accumulatedMs += Date.now() - visibleFrom;
    visibleFrom = 0;
    const id = getId();
    const seconds = toDwellSeconds(accumulatedMs, minSeconds);
    if (id && seconds !== null) {
      track(contentType, id, 'dwell', seconds);
      accumulatedMs = 0;
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') {
      flushDwell();
    } else {
      visibleFrom = Date.now();
    }
  }

  onMounted(() => {
    visibleFrom = Date.now();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushDwell);
  });

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', flushDwell);
    flushDwell();
  });
}
