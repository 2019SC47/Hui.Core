/**
 * 对齐 Core `RecommendItemDto` / `RecommendFeedDto`（RecommendDtos.cs）。
 * `/api/v1/recommend/home` 与 `/api/v2/feed/home`、`/api/v2/feed/following` 返回同一形状。
 */
export interface RecommendItemDto {
  contentType: string;
  contentId: string;
  title?: string;
  summary?: string;
  cover?: string;
  authorId?: string;
  authorName?: string;
  authorAvatar?: string;
  publishedAt: string;
  /** 服务端给出的推荐理由（如「来自你关注的作者」），客户端原样展示不改写 */
  reason: string;
}

/**
 * 游标分页，没有 totalCount。
 * For You 的游标是候选池内偏移（`RecommendService.CandidateCount = 300`），刷新会重算候选池，
 * 因此 nextCursor 为空只说明这一次候选批给完了，不等于全站没有内容。
 */
export interface RecommendFeedDto {
  items: RecommendItemDto[];
  nextCursor?: string | null;
}
