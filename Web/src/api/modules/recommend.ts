import http from '@/api/http';

import type { RecommendEventInput, RecommendFeedDto } from '@/types/activity';

/**
 * 对齐 Core/modules/Recommend 推荐接口（/api/v1/recommend）
 */

export async function getRecommendHome(
  cursor?: string | null,
  pageSize = 20,
): Promise<RecommendFeedDto> {
  return await http.get<RecommendFeedDto, RecommendFeedDto>('/v1/recommend/home', {
    params: { cursor: cursor || undefined, pageSize },
  });
}

export async function reportRecommendEvents(events: RecommendEventInput[]): Promise<void> {
  if (!events.length) return;
  await http.post<void, void>('/v1/recommend/events/batch', { events });
}

export async function hideRecommendItem(contentType: string, contentId: string): Promise<void> {
  await http.post<void, void>(
    `/v1/recommend/items/${encodeURIComponent(contentType)}/${encodeURIComponent(contentId)}/hide`,
  );
}
