import http from '@/api/http';

import type { RecommendEvent } from '@/utils/recommend-track';

/**
 * 对齐 Core RecommendController（api/v1/recommend）。
 * events/batch 为 [Authorize] + 裸 Task → 200 空响应体；埋点是旁路能力，
 * 请求失败由调用侧静默丢弃，这里统一带 silentError 让 401 / 5xx 都不弹 Toast。
 */
export async function addEvents(events: RecommendEvent[]): Promise<void> {
  await http.post<void, void>('/v1/recommend/events/batch', { events }, { silentError: true });
}

/** 对齐 RecommendController.HideAsync。失败要走统一 Toast，不带 silentError。 */
export async function hideRecommendItem(contentType: string, contentId: string): Promise<void> {
  await http.post<void, void>(
    `/v1/recommend/items/${encodeURIComponent(contentType)}/${encodeURIComponent(contentId)}/hide`,
  );
}
